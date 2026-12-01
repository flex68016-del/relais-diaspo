<?php

use App\Modules\Moderation\ContactDetectorService;

/**
 * Corpus de détection : 60 messages (30 à bloquer, 30 légitimes).
 * Seuils : rappel >= 90 %, précision >= 85 %.
 */
test('le détecteur de contacts atteint rappel >= 90% et précision >= 85% sur le corpus', function (): void {
    $corpus = json_decode(
        (string) file_get_contents(__DIR__.'/../fixtures/detection-corpus.json'),
        true,
        flags: JSON_THROW_ON_ERROR,
    );

    $detector = new ContactDetectorService;

    $tp = $fp = $tn = $fn = 0;
    $failures = [];

    foreach ($corpus['cases'] as $case) {
        $blocked = $detector->analyze($case['text'])->isBlocked;
        $expectBlock = $case['expect'] === 'block';

        if ($expectBlock && $blocked) {
            $tp++;
        } elseif (! $expectBlock && ! $blocked) {
            $tn++;
        } elseif (! $expectBlock && $blocked) {
            $fp++;
            $failures[] = "faux positif {$case['id']} : {$case['text']}";
        } else {
            $fn++;
            $failures[] = "faux négatif {$case['id']} : {$case['text']}";
        }
    }

    $recall = $tp / max(1, $tp + $fn);
    $precision = $tp / max(1, $tp + $fp);

    expect($failures)->toBeEmpty(
        'Échecs corpus : '.implode(' | ', $failures)
    );
    expect($recall)->toBeGreaterThanOrEqual(0.9)
        ->and($precision)->toBeGreaterThanOrEqual(0.85);
});
