<?php

namespace App\Modules\Moderation;

/**
 * Moteur de détection et de masquage des tentatives d'échange de contacts.
 * Chaîne : normalisation -> règles & dictionnaire -> score -> décision -> journalisation.
 */
class ContactDetectorService
{
    private const array NUMBER_WORDS = [
        'zero' => '0', 'zéro' => '0',
        'un' => '1', 'une' => '1', 'one' => '1',
        'deux' => '2', 'two' => '2',
        'trois' => '3', 'three' => '3',
        'quatre' => '4', 'four' => '4',
        'cinq' => '5', 'five' => '5',
        'six' => '6',
        'sept' => '7', 'seven' => '7',
        'huit' => '8', 'eight' => '8',
        'neuf' => '9', 'nine' => '9',
    ];

    private const array CONTACT_KEYWORDS = [
        'whatsapp' => 60,
        'whatsap' => 60,
        'watsapp' => 60,
        'wathsapp' => 60,
        'telegram' => 60,
        'télégram' => 60,
        'signal' => 40,
        'viber' => 50,
        'snapchat' => 50,
        'instagram' => 45,
        'facebook' => 45,
        'messenger' => 45,
        'tiktok' => 45,
        'arobase' => 55,
        'gmail' => 60,
        'yahoo' => 55,
        'hotmail' => 55,
        'outlook' => 55,
        'protonmail' => 60,
        'mon numero' => 55,
        'mon numéro' => 55,
        'ton numero' => 55,
        'ton numéro' => 55,
        'votre numero' => 50,
        'votre numéro' => 50,
        'mon tel' => 50,
        'mon téléphone' => 55,
        'appelle moi sur' => 55,
        'hors appli' => 65,
        'hors de l\'appli' => 70,
        'hors plateforme' => 70,
        'en dehors de l\'application' => 70,
        'en privé' => 40,
        'directement sans passer' => 65,
    ];

    private const array MANAGER_CONTACT_PATTERNS = [
        '/\b(numero|numéro|contact|tel|téléphone|mail|email|whatsapp)\b.{0,25}\b(responsable|admin|administrateur|manager|modérateur|support)\b/iu',
        '/\b(manager|responsable|admin|support)\'?s?\s+(contact|number|phone|email)\b/iu',
    ];

    /**
     * Analyse un texte et retourne le résultat de modération.
     *
     * @param  array<int, string>  $recentUserMessages  Messages récents de l'utilisateur dans la mission (détection multi-messages)
     */
    public function analyze(string $text, array $recentUserMessages = []): DetectionResult
    {
        $normalized = $this->normalize($text);
        $score = 0;
        $matchedRules = [];
        $category = 'clean';
        $filtered = $text;

        // 1. Demande de contact d'un responsable
        foreach (self::MANAGER_CONTACT_PATTERNS as $pattern) {
            if (preg_match($pattern, $text) || preg_match($pattern, $normalized)) {
                $score += 75;
                $matchedRules[] = 'manager_contact_request';
                $category = 'manager_contact';
                break;
            }
        }

        // 2. E-mails (classiques ou obfusqués: nom arobase gmail, nom [at] domain.com)
        if (preg_match('/[a-z0-9._%+-]+\s*(?:@|arobase|\[\s*at\s*\]|\(\s*at\s*\))\s*[a-z0-9.-]+\s*(?:\.|point|dot)\s*[a-z]{2,}/i', $normalized)
            || preg_match('/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i', $text)) {
            $score += 90;
            $matchedRules[] = 'email_detected';
            $category = 'email';
            $filtered = preg_replace('/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i', '[contact masqué]', $filtered) ?? $filtered;
        }

        // 3. Liens URL / réseaux sociaux (@pseudo, t.me, wa.me, http)
        if (preg_match('/(https?:\/\/|www\.|wa\.me\/|t\.me\/|fb\.com\/|facebook\.com\/|instagram\.com\/|tiktok\.com\/|snapchat\.com\/|bit\.ly\/)/i', $text)) {
            $score += 80;
            $matchedRules[] = 'url_detected';
            $category = $category === 'clean' ? 'link' : $category;
            $filtered = preg_replace('/(https?:\/\/\S+|www\.\S+|wa\.me\/\S+|t\.me\/\S+|fb\.com\/\S+|facebook\.com\/\S+|instagram\.com\/\S+|tiktok\.com\/\S+|snapchat\.com\/\S+|bit\.ly\/\S+)/i', '[lien masqué]', $filtered) ?? $filtered;
        }

        if (preg_match('/(?<!\S)@[a-z0-9_]{3,30}\b/i', $text)) {
            $score += 75;
            $matchedRules[] = 'social_handle';
            $category = $category === 'clean' ? 'social' : $category;
            $filtered = preg_replace('/(?<!\S)@[a-z0-9_]{3,30}\b/i', '[pseudo masqué]', $filtered) ?? $filtered;
        }

        // 4. Mots-clés de contournement / messagerie externe
        $lowerNorm = mb_strtolower($normalized);
        foreach (self::CONTACT_KEYWORDS as $keyword => $weight) {
            if (str_contains($lowerNorm, $keyword)) {
                $score += $weight;
                $matchedRules[] = 'keyword:'.$keyword;
                if ($category === 'clean') {
                    $category = str_contains($keyword, 'hors') || str_contains($keyword, 'dehors') ? 'bypass' : 'social';
                }
            }
        }

        // 5. Détection de numéros de téléphone (en excluant prix FCFA/XOF, quantités, dates, N° commande)
        $withoutSafeNumbers = $this->stripSafeNumericContexts($normalized);
        $digitsStream = $this->extractPhoneDigitSequences($withoutSafeNumbers);

        // Numéros fragmentés : groupes de 2-4 chiffres reliés par des séparateurs
        // (ex. "9122--4567") dont la somme des chiffres forme un numéro plausible.
        if ($digitsStream === []) {
            preg_match_all('/\d{2,4}(?:[\s.\-\/]+\d{2,4})+/', $withoutSafeNumbers, $fragmentMatches);
            $fragmentDigits = 0;
            foreach ($fragmentMatches[0] as $fragment) {
                $fragmentDigits += strlen(preg_replace('/\D+/', '', $fragment) ?? '');
            }
            if ($fragmentDigits >= 8 && $fragmentDigits <= 15) {
                $digitsStream = ['fragmented_phone'];
            }
        }

        if ($digitsStream !== []) {
            $score += 90;
            $matchedRules[] = 'phone_number';
            $category = $category === 'clean' ? 'phone' : $category;
            $filtered = $this->maskPhoneSequences($filtered);
        }

        // 6. Contournement multi-messages (morceaux de numéro sur 2-3 messages consécutifs)
        if ($score < 60 && $recentUserMessages !== []) {
            $combined = implode(' ', array_slice($recentUserMessages, -2)).' '.$withoutSafeNumbers;
            $combinedDigits = preg_replace('/\D+/', '', $combined) ?? '';
            $currentDigits = preg_replace('/\D+/', '', $withoutSafeNumbers) ?? '';
            if (strlen($currentDigits) >= 2 && strlen($currentDigits) <= 5 && strlen($combinedDigits) >= 8 && strlen($combinedDigits) <= 15) {
                $score += 75;
                $matchedRules[] = 'split_phone_bypass';
                $category = 'bypass';
                $filtered = '[message bloqué : contournement suspecté]';
            }
        }

        $isBlocked = $score >= 60;
        if ($isBlocked && $filtered === $text) {
            $filtered = '[contenu masqué par la modération]';
        }

        $warning = null;
        if ($category === 'manager_contact') {
            $warning = 'Politique de la plateforme : les coordonnées personnelles et celles des responsables ne sont jamais partagées. Une alerte a été transmise.';
        } elseif ($isBlocked) {
            $warning = 'Contact masqué : pour votre sécurité, tout échange de numéro, e-mail ou lien externe est interdit sur Relais Diaspora.';
        }

        return new DetectionResult(
            isBlocked: $isBlocked,
            score: min(100, $score),
            category: $category,
            matchedRules: array_values(array_unique($matchedRules)),
            filteredText: $filtered,
            warning: $warning,
        );
    }

    public function normalize(string $text): string
    {
        $clean = mb_strtolower($text);
        // Remplacement d'homoglyphes courants dans les chiffres déguisés
        $clean = strtr($clean, [
            'o' => 'o', // conservé pour les mots, traité dans les séquences mixtes
        ]);

        // Convertir les mots-nombres FR/EN en chiffres
        $words = preg_split('/(\s+|[,;:.!?()\[\]-]+)/u', $clean, -1, PREG_SPLIT_DELIM_CAPTURE) ?: [$clean];
        $mapped = array_map(function (string $token): string {
            $trimmed = trim($token);

            return self::NUMBER_WORDS[$trimmed] ?? $token;
        }, $words);
        $joined = implode('', $mapped);

        // Normaliser homoglyphes uniquement dans les tokens contenant déjà des chiffres (ex: 9O.l2.34.56)
        return preg_replace_callback('/\b[0-9olizsb.\-\s]{6,20}\b/i', function (array $m): string {
            if (! preg_match('/\d/', $m[0])) {
                return $m[0];
            }

            return strtr($m[0], [
                'o' => '0', 'O' => '0',
                'l' => '1', 'I' => '1', 'i' => '1',
                'z' => '2', 'Z' => '2',
                's' => '5', 'S' => '5',
                'b' => '8', 'B' => '8',
            ]);
        }, $joined) ?? $joined;
    }

    private function stripSafeNumericContexts(string $text): string
    {
        $patterns = [
            '/\b\d[\d\s.,]*\s*(fcfa|xof|cfa|eur|euro|euros|cad|usd|\$|€|kg|g|l|litres?|m|m2|m²|cm|km|sac|sacs|heures?|h|jours?|j|mois|ans?)\b/iu',
            '/\b(commande|cmd|ref|réf|facture|mission|devis|lot)\s*#?\s*\d{3,10}\b/iu',
            '/\b\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}\b/',
            '/\b\d{4}\-\d{2}\-\d{2}\b/',
            '/\b(?:19|20)\d{2}\s*[-–]\s*(?:19|20)\d{2}\b/',
        ];

        return preg_replace($patterns, ' ', $text) ?? $text;
    }

    /**
     * @return array<int, string>
     */
    private function extractPhoneDigitSequences(string $text): array
    {
        preg_match_all('/(?:\+?\d[\s.\-\/]?){8,15}/', $text, $matches);

        $found = [];
        foreach ($matches[0] as $candidate) {
            $digits = preg_replace('/\D+/', '', $candidate) ?? '';
            if (strlen($digits) >= 8 && strlen($digits) <= 15) {
                $found[] = $digits;
            }
        }

        return $found;
    }

    private function maskPhoneSequences(string $text): string
    {
        return preg_replace('/(?:\+?\d[\s.\-\/]?){8,15}/', '[numéro masqué] ', $text) ?? $text;
    }
}
