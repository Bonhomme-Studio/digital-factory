# Rapport de génération — Exemple Digital Factory

Généré le 2026-12-10 19:21
Starter : version 1.2.2


## Polices

- Roboto : police libre hébergée avec le site

## Accueil → index.html

- header (entries=on) : 0/9 textes modifiés, 0/0 images
  - textes Figma non placés : "Lorem Ipsum"
- hero (size=xl) : 0/2 textes modifiés, 1/1 images
- paragraph (style=center size=s) : 0/7 textes modifiés, 0/0 images
  - élément HTML sans texte Figma (laissé tel quel) : "1"
  - élément HTML sans texte Figma (laissé tel quel) : "2"
  - élément HTML sans texte Figma (laissé tel quel) : "3"
- editorial (orientation=text-image size=m) : 0/5 textes modifiés, 0/1 images
  - image non téléchargée : c580271e482724263ce2cc2949a73b5ee6ad9c75
- editorial (orientation=image-text size=m) : 1/5 textes modifiés, 0/1 images
  - image non téléchargée : c580271e482724263ce2cc2949a73b5ee6ad9c75
- editorial (orientation=text-image size=m) : 0/5 textes modifiés, 0/1 images
  - image non téléchargée : c580271e482724263ce2cc2949a73b5ee6ad9c75
- paragraph (style=center size=s) : 0/7 textes modifiés, 0/0 images
  - élément HTML sans texte Figma (laissé tel quel) : "1"
  - élément HTML sans texte Figma (laissé tel quel) : "2"
  - élément HTML sans texte Figma (laissé tel quel) : "3"
- Testimonials (slider=off size=s) : 6/21 textes modifiés, 6/6 images
- faq (size=s) : 0/6 textes modifiés, 0/0 images
  - élément HTML sans texte Figma (laissé tel quel) : "Vivamus tincidunt malesuada lorem eget sodales. Pr"
  - élément HTML sans texte Figma (laissé tel quel) : "Vivamus tincidunt malesuada lorem eget sodales. Pr"
- Logos (columns=8 size=s) : 0/2 textes modifiés, 0/0 images
- push (style=double size=m) : 1/8 textes modifiés, 2/2 images
- footer (unique) : 0/44 textes modifiés, 0/0 images
  - textes Figma non placés : "/", "/", "/", "/", "/"
- ⚠️ Boutons et liens sans destination (12) : « Entrée 01 » (header) ×2 ; « Entrée 02 » (header) ×2 ; « Entrée 03 » (header) ×2 ; « Entrée 04 » (header) ×2 ; « Entrée 05 » (header) ×2 ; « Entrée 06 » (header) ×2 ; « Expertises » (header) ×2 ; « Lorem Ipsum » (header) ×7 ; « Newsletter » (header) ; « Button » (paragraph) ×2 ; « Lorem Ipsum » (editorial) ×6 ; « Lorem Ipsum » (push) ×2
- Pied de page (10 sans lien) :
  - ✅ « Home » → index.html
  - ⚠️ « Page » → aucun lien ×5
  - ⚠️ « (sans libellé) » → aucun lien
  - ⚠️ « Lorem Ipsum » → aucun lien
  - ⚠️ « Lorem ipsum » → aucun lien ×20
  - ⚠️ « Mentions légales » → aucun lien
  - ⚠️ « Politiques de confidentialité » → aucun lien
  - ⚠️ « Honoraires de négociation » → aucun lien
  - ⚠️ « Remises » → aucun lien
  - ⚠️ « Plan du site » → aucun lien
  - ⚠️ « Plan d’accès » → aucun lien
- Accessibilité : premier titre de la page passé en h1
- SEO : « Exemple Digital Factory » (title/description par défaut : compléter seo.json)

## Accessibilité (audit axe-core, normes WCAG A/AA)

- index.html : ✅ aucune erreur détectée

- Contrastes des couleurs (tableau de variables) : ✅ conformes

## Avant publication — questions à poser

- ❓ 22 bouton(s) ou lien(s) sans destination (détail par page ci-dessus, pied de page compris) : les poser dans Figma (prototype « Navigate to » / « Open link » sur les planches Desktop 1920) ou valider les suggestions.
- Aucun formulaire.

- ❓ Le site doit-il utiliser Google Analytics ? Si oui : identifiant G-XXXX dans project.json ("analytics": { "ga4": "…" }) → bandeau de cookies ajouté automatiquement.

## Référencement

- robots.txt : préproduction, indexation interdite
- sitemap.xml : non généré (renseigner "url" dans project.json)
- llms.txt : généré
- favicon : ⚠️ absent (projects/exemple/favicon.svg)
- 404 : ⚠️ pas de planche « 404 » dans la page DA
- textes alternatifs manquants : 9 (compléter images dans seo.json)

