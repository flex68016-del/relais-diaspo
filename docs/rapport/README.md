# Rapport de soutenance — Relais Diaspora

## Fichiers

- `00-sources-rapport.md` — plan des 17 slides (source de vérité du contenu).
- `generer_rapport.py` — script de génération (python-pptx + reportlab).
- `rapport-relais-diaspora.pptx` — support PowerPoint (16:9).
- `rapport-relais-diaspora.pdf` — export PDF (A4 paysage, 17 pages).

## Régénérer

```bash
# 1. Exporter les diagrammes Mermaid (si .mmd modifiés) — nécessite Chrome/Edge local :
npx -y @mermaid-js/mermaid-cli -p docs/diagrams/puppeteer-config.json \
  -i docs/diagrams/01-mcd-donnees.mmd -o docs/diagrams/01-mcd-donnees.png
# (idem pour 02 → 06)

# 2. Générer PPTX + PDF :
python docs/rapport/generer_rapport.py
```

Prérequis Python : `pip install python-pptx reportlab pillow`.

## Modifier le contenu

Tout le texte des slides est dans la liste `SLIDES` de `generer_rapport.py` —
éditer les chaînes, relancer le script. Pour changer la structure d'une slide,
ajouter un nouveau `kind` ou adapter les rendus `gen_pptx()` / `gen_pdf()`.

Le plan détaillé slide par slide reste dans `00-sources-rapport.md` ;
penser à le mettre à jour si le contenu change.
