# -*- coding: utf-8 -*-
"""
Génère le rapport de soutenance Relais Diaspora en .pptx et .pdf.

Usage :  python docs/rapport/generer_rapport.py
Sortie : docs/rapport/rapport-relais-diaspora.pptx
         docs/rapport/rapport-relais-diaspora.pdf

Les diagrammes Mermaid doivent être exportés en PNG au préalable dans
docs/diagrams/ (voir README en bas de fichier).
"""

import os
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image as RLImage,
    PageBreak, KeepTogether,
)
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
from pptx.oxml.ns import qn

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
DIAG = os.path.join(ROOT, "docs", "diagrams")
PPTX_OUT = os.path.join(HERE, "rapport-relais-diaspora.pptx")
PDF_OUT = os.path.join(HERE, "rapport-relais-diaspora.pdf")

# ---------------------------------------------------------------------------
# Palette & helpers
# ---------------------------------------------------------------------------
NAVY = RGBColor(0x14, 0x30, 0x4A)
BLUE = RGBColor(0x2E, 0x86, 0xC1)
LIGHT = RGBColor(0xEC, 0xF3, 0xF8)
GREY = RGBColor(0x55, 0x5F, 0x6B)
ORANGE = RGBColor(0xE8, 0x77, 0x22)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)

RNAVY = colors.HexColor("#14304A")
RBLUE = colors.HexColor("#2E86C1")
RLIGHT = colors.HexColor("#ECF3F8")
RGREY = colors.HexColor("#555F6B")

SW, SH = Inches(13.333), Inches(7.5)   # 16:9


def img(name):
    p = os.path.join(DIAG, name)
    return p if os.path.exists(p) else None


def diag01(): return img("01-mcd-donnees.png")
def diag02(): return img("02-cycle-vie-mission.png")
def diag03(): return img("03-paiement-sequestre.png")
def diag04(): return img("04-sequence-paiement-webhook.png")
def diag05(): return img("05-sequence-appel-livekit.png")
def diag06(): return img("06-architecture-reseau.png")


# ---------------------------------------------------------------------------
# Contenu des slides (source unique PPTX + PDF)
# ---------------------------------------------------------------------------
SLIDES = [
    {"kind": "title",
     "title": "Relais Diaspora",
     "subtitle": "Commander, suivre et payer à distance, sans jamais échanger ses contacts.",
     "meta": "Projet de fin d'études · Simplon · PWA React 19 + API Laravel 13 · Binôme — 8 jours"},

    {"kind": "bullets",
     "title": "Contexte & problématique",
     "bullets": [
        "La diaspora togolaise finance à distance des services au pays : courses, gardiennage, travaux, maisons — via des proches, sans garantie ni historique.",
        "Transferts de fonds vers le Togo ≈ 405,8 Md FCFA en 2024 (source : BCEAO — référence exacte à vérifier avant impression).",
        "Problèmes : dépendance aux proches, argent envoyé avant la preuve, numéros personnels exposés, litiges sans arbitre.",
     ]},

    {"kind": "bullets",
     "title": "Solution : une plateforme de confiance",
     "bullets": [
        "Moteur unifié de demandes : course · service · maison · construction.",
        "Zéro échange de contacts : pseudonymes + détection et modération côté serveur.",
        "Paiement en séquestre à double confirmation : l'argent ne part qu'après remise validée puis confirmée.",
        "Suivi horodaté avec preuves, chat filtré, appel audio anonyme, usage hors connexion (PWA).",
        "Vitrine publique (landing, à propos) + espace membre : profil, préférences, notifications, conversations.",
     ]},

    {"kind": "table",
     "title": "Personas & parcours clés",
     "headers": ["Persona", "Rôle", "Besoin clé"],
     "rows": [
        ["Akouvi", "Client diaspora", "Commander en < 3 min, suivre avec preuves datées, payer sans se faire tromper"],
        ["Koffi", "Intervenant local", "Missions régulières et paiement garanti sans contestation injustifiée"],
        ["Afi", "Responsable", "Valider les intervenants, surveiller les alertes, arbitrer les litiges"],
        ["Komi", "Administrateur", "Gérer rôles, seuils métier et santé technique"],
     ],
     "bullets": [
        "User stories priorisées MoSCoW : US-01 → US-10 (auth/OTP, validation intervenant, moteur unifié, offres, suivi + code de remise, chat filtré, appel anonyme, séquestre, hors-ligne, avis).",
        "Parcours démo : publier en < 3 min → offre → mission → remise par code à usage unique → paiement séquestre.",
     ]},

    {"kind": "image",
     "title": "Architecture système : 3 réseaux cloisonnés",
     "bullets": [
        "PWA React 19 + Vite (Workbox) → WAF ModSecurity OWASP CRS 4.25 → Nginx → API Laravel 13 (PHP 8.4-FPM) + Reverb (WebSocket) + worker Redis.",
        "LiveKit (WebRTC/TURN) sur le réseau edge ; PostgreSQL 18 + Redis 7 sur réseau data interne, sans port publié.",
        "8 services Docker, 3 réseaux (edge / app / data internal) ; seuls le WAF (80/443) et LiveKit publient des ports.",
     ],
     "image": diag06(), "img_pos": "right"},

    {"kind": "image",
     "title": "Modélisation MCD / MLD",
     "bullets": [
        "12 tables ; moteur unifié service_requests (type + payload JSON) ; missions en 1:1 avec requests.",
        "payments + payment_ledger_entries append-only ; moderation_alerts ; audit_logs.",
        "Alternative « 4 tables distinctes » écartée (ADR-0001).",
     ],
     "image": diag01(), "img_pos": "right"},

    {"kind": "table",
     "title": "Sécurité : analyse STRIDE",
     "headers": ["Menace", "Parade implémentée"],
     "rows": [
        ["Spoofing", "Tokens Sanctum révocables ; webhook PSP signé HMAC-SHA256 + timestamp ≤ 300 s ; jeton LiveKit JWT HS256 TTL 10 min"],
        ["Tampering", "Idempotency-Key unique ; montants entiers FCFA calculés côté serveur ; journal append-only"],
        ["Repudiation", "Code de remise à usage unique haché + OTP de confirmation + journal d'audit horodaté"],
        ["Disclosure", "DTO stricts sans email/phone ; pseudonymes ; TURN masque les IP ; purge EXIF"],
        ["DoS", "WAF ModSecurity CRS 4.25 + rate limiting Redis (auth, OTP, chat, paiement)"],
        ["Elevation of Privilege", "Laravel Policies par rôle et par objet (Mission, Payment, Backoffice) testées par Pest"],
     ],
     "bullets": [
        "Secrets hors code ; gitleaks + Trivy (CRITICAL/HIGH) dans la CI.",
     ]},

    {"kind": "bullets",
     "title": "Détection des contacts : garantir « zéro échange »",
     "bullets": [
        "Chaîne : normalisation Unicode / homoglyphes / mots-nombres (FR-EN) → règles regex + dictionnaire pondéré → score → masquage/blocage (seuil 60) → alerte responsable → restriction auto après 3 récidives / 7 j.",
        "Détection multi-messages (split_phone_bypass) ; tout message passe par l'API avant diffusion Reverb — le WAF ne voit pas le WebSocket (ADR-0002).",
        "Corpus de 60 messages : rappel 100 %, précision 100 % mesurés (cibles : rappel ≥ 90 %, précision ≥ 85 %).",
     ]},

    {"kind": "two_images",
     "title": "Paiement séquestre à double confirmation",
     "bullets": [
        "Machine à états : INITIE → ATTENTE_FONDS → SEQUESTRE → VERSEMENT_ENVOYÉ → ATTENTE_CONFIRMATION → CLOTURE (+ LITIGE, REMBOURSE).",
        "Webhook PSP : signature HMAC-SHA256 + hash_equals ; Idempotency-Key ; lockForUpdate ; litiges tranchés par le responsable (72 h).",
     ],
     "images": [diag03(), diag04()]},

    {"kind": "image",
     "title": "Cycle de vie d'une mission",
     "bullets": [
        "États : assigned → in_progress → proof_submitted → on_the_way → delivered → confirmed.",
        "Remise validée par code à usage unique haché ; étapes horodatées avec preuves photo/reçu sur disque privé.",
     ],
     "image": diag02(), "img_pos": "right"},

    {"kind": "bullets",
     "title": "PWA : installable, hors connexion, accessible",
     "bullets": [
        "Manifest standalone + icônes 192/512 + lang fr → installable « Ajouter à l'écran d'accueil ».",
        "Workbox : precache + runtime NetworkFirst (timeout 4 s, cache 7 j) sur /api/v1/requests et /missions.",
        "IndexedDB (idb) pour la lecture hors connexion réelle ; React Query pour la synchronisation.",
        "Pages publiques (landing, à propos) et espace membre : tableau de bord, profil public, paramètres et préférences, notifications, conversations.",
        "Offres de service avec pièce jointe (portfolio, références) visible côté client ; statistiques back-office.",
     ]},

    {"kind": "image",
     "title": "Appels audio anonymes (LiveKit / WebRTC)",
     "bullets": [
        "Salle mission-{id} ; jeton JWT HS256 TTL 10 min, identity = pseudonyme, canPublishData: false.",
        "Vérification MissionPolicy avant émission ; TURN intégré activé (livekit.yaml + ports RTC 3478 / UDP) ; aucun enregistrement ; HTTPS requis ; Permissions-Policy microphone=(self).",
     ],
     "image": diag05(), "img_pos": "right"},

    {"kind": "table",
     "title": "Conformité loi togolaise n° 2019-014",
     "headers": ["Exigence", "Implémentation"],
     "rows": [
        ["Consentement explicite", "Case à cocher horodatée à l'inscription + bannière avant le premier message du chat"],
        ["Finalité limitée", "email / phone / pièce servent uniquement à l'auth, la validation et les notifications"],
        ["Minimisation", "Seul le pseudonyme est visible ; métadonnées EXIF des photos purgées"],
        ["Conservation & suppression", "DELETE /api/v1/auth/me → anonymisation des données personnelles"],
     ],
     "bullets": [
        "Honnêteté : politique de conservation détaillée à finaliser (point restant documenté).",
     ]},

    {"kind": "table",
     "title": "Tests & qualité",
     "headers": ["Outil", "Ce qui est vérifié", "Résultat"],
     "rows": [
        ["Pest (PHPUnit)", "Transitions paiement, idempotence webhook, détection contacts (corpus 60), policies, profil/notifications/offres", "39 / 39 ✅ (220 assertions)"],
        ["Vitest + Testing Library", "Client API, composants UI, utilitaires", "23 / 23 ✅"],
        ["Playwright", "Parcours CDC : course complète publication→clôture, message avec contact bloqué", "4 / 4 ✅"],
        ["ESLint + tsc / Pint + PHPStan", "Lint et analyse statique front / back", "0 erreur ✅"],
        ["Lighthouse", "PWA / performance / accessibilité", "Accessibilité 100 ✅"],
     ],
     "bullets": [
        "Couverture cible ≥ 80 % ; corpus détection : rappel 100 %, précision 100 % (cibles ≥ 90 % / ≥ 85 %).",
     ]},

    {"kind": "bullets",
     "title": "DevOps : Docker, CI/CD, WAF",
     "bullets": [
        "compose.yaml : 8 services, 3 réseaux cloisonnés (edge / app / data internal) ; seuls WAF et LiveKit publient des ports ; healthchecks.",
        "Lancement en une commande : scripts/lancement.sh (copie les .env, build, démarrage, migrate --seed).",
        "Contrat OpenAPI (docs/api/openapi.yaml) + collection Bruno 23 requêtes couvrant tout le parcours.",
        "WAF ModSecurity OWASP CRS 4.25, paranoia 1, exclusions justifiées pour le chat français ; rate limiting (login/OTP/chat/paiement) + CSP.",
        "CI GitHub Actions : gitleaks → backend QA (Pint / PHPStan / Pest sur Postgres 18 + Redis 7) → frontend QA (ESLint / tsc / Vitest / build) → build image + Trivy (CRITICAL/HIGH bloquants).",
     ]},

    {"kind": "bullets",
     "title": "Démonstration live (3 min)",
     "bullets": [
        "1. Login client akouvi@diaspora.test → publier une demande (< 3 min).",
        "2. Login intervenant koffi@intervenant.test → offre (+ pièce jointe) → acceptation → paiement séquestré.",
        "3. Déroulé mission : étapes horodatées + preuve → code de remise → confirmation → reçu REC-XXXXXX.",
        "4. Tentative d'envoi d'un numéro dans le chat → masqué en direct + alerte back-office.",
        "5. Notifications, profil et paramètres depuis l'espace membre.",
     ]},

    {"kind": "two_col",
     "title": "Bilan, limites & perspectives",
     "left_title": "Limites assumées",
     "left": [
        "PSP simulé (pas de paiement réel) ; OTP simulé.",
        "TURN LiveKit en mode dev : credentials de production à fournir.",
        "Purge EXIF des photos et politique de conservation à finaliser ; pas d'app mobile native.",
        "Corpus de détection à enrichir.",
     ],
     "right_title": "Perspectives",
     "right": [
        "Application mobile native (React Native / Flutter ou TWA).",
        "Intégration PSP réelle (FedaPay / Flutterwave).",
        "TURN production, push notifications, multilingue.",
     ]},
]

# ---------------------------------------------------------------------------
# Génération PPTX
# ---------------------------------------------------------------------------
def set_run(run, size=18, bold=False, color=GREY, font="Calibri"):
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color
    run.font.name = font


def add_textbox(slide, left, top, width, height, text, size=18, bold=False,
                color=GREY, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, font="Calibri"):
    box = slide.shapes.add_textbox(left, top, width, height)
    tf = box.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    tf.margin_left = tf.margin_right = Inches(0.05)
    tf.margin_top = tf.margin_bottom = Inches(0.02)
    for i, line in enumerate(text.split("\n")):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        r = p.add_run(); r.text = line
        set_run(r, size=size, bold=bold, color=color, font=font)
    return box


def add_bullets(slide, left, top, width, height, bullets, size=16, gap=6):
    box = slide.shapes.add_textbox(left, top, width, height)
    tf = box.text_frame
    tf.word_wrap = True
    for i, b in enumerate(bullets):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.space_after = Pt(gap)
        lvl = 0
        txt = b
        if b.startswith("  "):
            lvl = 1; txt = b.strip()
        r1 = p.add_run(); r1.text = ("▪ " if lvl == 0 else "– ")
        set_run(r1, size=size, bold=False, color=BLUE if lvl == 0 else GREY)
        r2 = p.add_run(); r2.text = txt
        set_run(r2, size=size, bold=(lvl == 0), color=NAVY if lvl == 0 else GREY)
        p.level = lvl
    return box


def add_pic_fit(slide, path, left, top, max_w, max_h):
    from PIL import Image as PILImage  # python-pptx dépend de Pillow
    with PILImage.open(path) as im:
        w, h = im.size
    scale = min(max_w / w, max_h / h)
    pw, ph = int(w * scale), int(h * scale)
    return slide.shapes.add_picture(path, left, top, width=pw, height=ph)


def header(slide, title):
    # bandeau titre
    bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, SW, Inches(0.9))
    bar.fill.solid(); bar.fill.fore_color.rgb = NAVY; bar.line.fill.background()
    bar.shadow.inherit = False
    add_textbox(slide, Inches(0.5), Inches(0.12), SW - Inches(1), Inches(0.7),
                title, size=28, bold=True, color=WHITE)
    # filet accent
    f = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, Inches(0.9), SW, Inches(0.06))
    f.fill.solid(); f.fill.fore_color.rgb = ORANGE; f.line.fill.background()
    f.shadow.inherit = False


def add_table(slide, left, top, width, headers, rows, col_widths=None,
              font_size=13, row_h=0.42):
    nrows, ncols = len(rows) + 1, len(headers)
    shp = slide.shapes.add_table(nrows, ncols, left, top, width,
                                 Inches(row_h * nrows))
    tbl = shp.table
    if col_widths:
        for i, cw in enumerate(col_widths):
            tbl.columns[i].width = Inches(cw)
    for j, h in enumerate(headers):
        c = tbl.cell(0, j)
        c.fill.solid(); c.fill.fore_color.rgb = NAVY
        c.vertical_anchor = MSO_ANCHOR.MIDDLE
        c.text_frame.word_wrap = True
        p = c.text_frame.paragraphs[0]; r = p.add_run(); r.text = h
        set_run(r, size=font_size, bold=True, color=WHITE)
    for i, row in enumerate(rows, start=1):
        for j, val in enumerate(row):
            c = tbl.cell(i, j)
            if i % 2 == 0:
                c.fill.solid(); c.fill.fore_color.rgb = LIGHT
            c.vertical_anchor = MSO_ANCHOR.MIDDLE
            c.text_frame.word_wrap = True
            p = c.text_frame.paragraphs[0]; r = p.add_run(); r.text = str(val)
            set_run(r, size=font_size, bold=(j == 0), color=NAVY if j == 0 else GREY)
    return shp


def footer(slide, num):
    add_textbox(slide, Inches(0.5), SH - Inches(0.4), Inches(8), Inches(0.3),
                "Relais Diaspora — Projet de fin d'études Simplon", size=10, color=GREY)
    add_textbox(slide, SW - Inches(1.2), SH - Inches(0.4), Inches(0.7), Inches(0.3),
                str(num), size=11, bold=True, color=GREY, align=PP_ALIGN.RIGHT)


def gen_pptx():
    prs = Presentation()
    prs.slide_width = SW
    prs.slide_height = SH
    blank = prs.slide_layouts[6]

    for idx, s in enumerate(SLIDES, start=1):
        slide = prs.slides.add_slide(blank)
        kind = s["kind"]

        if kind == "title":
            bg = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, SW, SH)
            bg.fill.solid(); bg.fill.fore_color.rgb = NAVY; bg.line.fill.background()
            bg.shadow.inherit = False
            add_textbox(slide, Inches(1), Inches(2.2), SW - Inches(2), Inches(1.4),
                        s["title"], size=54, bold=True, color=WHITE, align=PP_ALIGN.CENTER)
            f = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(4.7), Inches(3.7),
                                       Inches(4), Inches(0.07))
            f.fill.solid(); f.fill.fore_color.rgb = ORANGE; f.line.fill.background()
            f.shadow.inherit = False
            add_textbox(slide, Inches(1), Inches(3.9), SW - Inches(2), Inches(1.2),
                        s["subtitle"], size=24, color=RGBColor(0xBF, 0xD7, 0xEA),
                        align=PP_ALIGN.CENTER)
            add_textbox(slide, Inches(1), Inches(6.3), SW - Inches(2), Inches(0.5),
                        s["meta"], size=16, color=RGBColor(0x8F, 0xA8, 0xC4),
                        align=PP_ALIGN.CENTER)
            continue

        header(slide, s["title"])

        if kind == "bullets":
            add_bullets(slide, Inches(0.6), Inches(1.25), Inches(12.1), Inches(5.8),
                        s["bullets"], size=20)
        elif kind == "image":
            if s.get("image"):
                add_pic_fit(slide, s["image"], Inches(0.6), Inches(1.25),
                            Inches(7.0), Inches(5.8))
                add_bullets(slide, Inches(7.9), Inches(1.4), Inches(5.0), Inches(5.6),
                            s["bullets"], size=17, gap=10)
            else:
                add_bullets(slide, Inches(0.6), Inches(1.25), Inches(12.1), Inches(5.8),
                            s["bullets"] + ["[Diagramme : export PNG du .mmd non disponible — régénérer avec mermaid-cli]"],
                            size=18)
        elif kind == "two_images":
            imgs = [p for p in s.get("images", []) if p]
            if imgs:
                w = Inches(6.0) if len(imgs) == 2 else Inches(7.0)
                x = Inches(0.6)
                for p in imgs:
                    add_pic_fit(slide, p, x, Inches(1.25), w, Inches(4.6))
                    x += Inches(6.3)
            add_bullets(slide, Inches(0.6), Inches(6.0), Inches(12.1), Inches(1.2),
                        s["bullets"], size=16, gap=4)
        elif kind == "table":
            widths = {4: [1.4, 3.2, 7.2], 3: [2.0, 5.6, 4.2], 2: [2.2, 9.6]}.get(
                len(s["headers"]))
            tbl_top = Inches(1.2)
            if kind == "table" and len(s.get("bullets", [])):
                n_rows = len(s["rows"]) + 1
                row_h = 0.55 if len(s["headers"]) == 4 else 0.7
                tbl_h = Inches(row_h * n_rows)
                add_table(slide, Inches(0.6), tbl_top, Inches(12.1),
                          s["headers"], s["rows"], col_widths=widths,
                          font_size=14, row_h=row_h)
                add_bullets(slide, Inches(0.6), tbl_top + tbl_h + Inches(0.15),
                            Inches(12.1), Inches(7.5) - (tbl_top + tbl_h),
                            s["bullets"], size=16, gap=4)
            else:
                add_table(slide, Inches(0.6), tbl_top, Inches(12.1),
                          s["headers"], s["rows"], col_widths=widths,
                          font_size=15, row_h=0.8)
        elif kind == "two_col":
            for x0, tkey, lkey in [(0.6, "left_title", "left"), (6.9, "right_title", "right")]:
                add_textbox(slide, Inches(x0), Inches(1.2), Inches(5.9), Inches(0.5),
                            s[tkey], size=22, bold=True, color=BLUE)
                box = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE,
                                             Inches(x0), Inches(1.7), Inches(5.9), Inches(5.2))
                box.fill.solid(); box.fill.fore_color.rgb = LIGHT
                box.line.color.rgb = BLUE; box.line.width = Pt(1)
                box.shadow.inherit = False
                add_bullets(slide, Inches(x0 + 0.25), Inches(1.95), Inches(5.4), Inches(4.8),
                            s[lkey], size=16, gap=8)

        footer(slide, idx)

    prs.save(PPTX_OUT)
    print("PPTX ->", PPTX_OUT)


# ---------------------------------------------------------------------------
# Génération PDF (reportlab)
# ---------------------------------------------------------------------------
ST_TITLE = ParagraphStyle("t", fontName="Helvetica-Bold", fontSize=30,
                          textColor=RNAVY, alignment=TA_CENTER, spaceAfter=6)
ST_SUB = ParagraphStyle("st", fontName="Helvetica", fontSize=16,
                        textColor=RGREY, alignment=TA_CENTER, spaceAfter=10)
ST_META = ParagraphStyle("m", fontName="Helvetica", fontSize=11,
                         textColor=RGREY, alignment=TA_CENTER)
ST_H = ParagraphStyle("h", fontName="Helvetica-Bold", fontSize=20,
                      textColor=colors.white, spaceAfter=2)
ST_B = ParagraphStyle("b", fontName="Helvetica", fontSize=13, leading=18,
                      textColor=RNAVY, spaceAfter=5, leftIndent=14,
                      bulletIndent=0)
ST_NOTE = ParagraphStyle("n", fontName="Helvetica-Oblique", fontSize=10,
                         textColor=RGREY, spaceBefore=6)
ST_CELL = ParagraphStyle("c", fontName="Helvetica", fontSize=10, leading=13,
                         textColor=RNAVY)
ST_CELLB = ParagraphStyle("cb", fontName="Helvetica-Bold", fontSize=10,
                          leading=13, textColor=colors.white)


def esc(t):
    return t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def pdf_image(path, max_w, max_h):
    """Retourne une Image reportlab calibrée, ou None."""
    if not path:
        return None
    from PIL import Image as PILImage
    with PILImage.open(path) as im:
        w, h = im.size
    scale = min(max_w / w, max_h / h)
    return RLImage(path, width=w * scale, height=h * scale)


def gen_pdf():
    pw, ph = landscape(A4)  # ~842 x 595 pt
    doc = SimpleDocTemplate(PDF_OUT, pagesize=landscape(A4),
                            leftMargin=40, rightMargin=40,
                            topMargin=40, bottomMargin=40)
    story = []

    for idx, s in enumerate(SLIDES, start=1):
        kind = s["kind"]
        if kind == "title":
            story.append(Spacer(1, 180))
            story.append(Paragraph(esc(s["title"]), ST_TITLE))
            story.append(Spacer(1, 10))
            story.append(Paragraph(esc(s["subtitle"]), ST_SUB))
            story.append(Spacer(1, 16))
            story.append(Paragraph(esc(s["meta"]), ST_META))
            story.append(PageBreak())
            continue

        # bandeau titre
        hdr = Table([[Paragraph(esc(s["title"]), ST_H)]], colWidths=[pw - 80])
        hdr.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), RNAVY),
            ("LEFTPADDING", (0, 0), (-1, -1), 12),
            ("TOPPADDING", (0, 0), (-1, -1), 10),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
        ]))
        story.append(hdr)
        story.append(Spacer(1, 10))

        if kind in ("bullets", "image"):
            if kind == "image" and s.get("image"):
                img = pdf_image(s["image"], 340, 380)
                if img:
                    cell_img = Table([[img]], colWidths=[360])
                    cell_img.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP")]))
                    txt_flow = [Paragraph(f"&bull; {esc(b)}", ST_B)
                                for b in s["bullets"]]
                    cell_txt = Table([[txt_flow]], colWidths=[pw - 80 - 380])
                    cell_txt.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP")]))
                    row = Table([[cell_img, cell_txt]], colWidths=[370, pw - 80 - 370])
                    row.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP")]))
                    story.append(row)
                else:
                    for b in s["bullets"]:
                        story.append(Paragraph(f"&bull; {esc(b)}", ST_B))
            else:
                for b in s["bullets"]:
                    story.append(Paragraph(f"&bull; {esc(b)}", ST_B))

        elif kind == "two_images":
            imgs = [pdf_image(p, 250, 300) for p in s.get("images", []) if p]
            imgs = [i for i in imgs if i]
            if imgs:
                cols = []
                widths = []
                for im in imgs:
                    cols.append(Table([[im]], colWidths=[(pw - 80) / len(imgs)]))
                    widths.append((pw - 80) / len(imgs))
                row = Table([cols], colWidths=widths)
                row.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"),
                                        ("ALIGN", (0, 0), (-1, -1), "CENTER")]))
                story.append(row)
            for b in s["bullets"]:
                story.append(Paragraph(f"&bull; {esc(b)}", ST_B))

        elif kind == "table":
            headers = s["headers"]
            data = [[Paragraph(esc(h), ST_CELLB) for h in headers]]
            for r in s["rows"]:
                data.append([Paragraph(esc(c), ST_CELLB if j == 0 else ST_CELL)
                             for j, c in enumerate(r)])
            ncols = len(headers)
            avail = pw - 80
            if ncols == 2:
                ws = [avail * 0.25, avail * 0.75]
            elif ncols == 3:
                ws = [avail * 0.15, avail * 0.5, avail * 0.35]
            else:
                ws = [avail * f for f in (0.12, 0.27, 0.61)]
            t = Table(data, colWidths=ws, repeatRows=1)
            t.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), RNAVY),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#B9C6D4")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1),
                 [colors.white, RLIGHT]),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]))
            story.append(t)
            story.append(Spacer(1, 8))
            for b in s.get("bullets", []):
                story.append(Paragraph(f"&bull; {esc(b)}", ST_B))

        elif kind == "two_col":
            cols = []
            for tkey, lkey in [("left_title", "left"), ("right_title", "right")]:
                inner = [Paragraph(f'<font color="#2E86C1"><b>{esc(s[tkey])}</b></font>',
                                   ST_B)]
                inner += [Paragraph(f"&bull; {esc(b)}", ST_B) for b in s[lkey]]
                box = Table([[inner]], colWidths=[(pw - 80) / 2 - 14])
                box.setStyle(TableStyle([
                    ("BACKGROUND", (0, 0), (-1, -1), RLIGHT),
                    ("BOX", (0, 0), (-1, -1), 1, RBLUE),
                    ("LEFTPADDING", (0, 0), (-1, -1), 10),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                    ("TOPPADDING", (0, 0), (-1, -1), 8),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
                ]))
                cols.append(box)
            row = Table([[cols[0], cols[1]]], colWidths=[(pw - 80) / 2 - 7,
                                                        (pw - 80) / 2 - 7])
            row.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"),
                                     ("LEFTPADDING", (0, 0), (-1, -1), 0),
                                     ("RIGHTPADDING", (0, 0), (-1, -1), 14)]))
            story.append(row)

        story.append(Spacer(1, 4))
        story.append(Paragraph(
            f"Relais Diaspora — slide {idx}/{len(SLIDES)}", ST_NOTE))
        story.append(PageBreak())

    doc.build(story)
    print("PDF  ->", PDF_OUT)


if __name__ == "__main__":
    gen_pptx()
    gen_pdf()
