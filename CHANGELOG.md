# Starter Bonhomme — versions

Chaque site généré note la version du starter utilisée (`<meta name="generator">` et rapport). Avant toute
nouvelle version : `node factory/test-blocks.mjs` compare les 27 blocs à la version précédente (1440 et 375 px) ;
tout écart doit être voulu et décrit ici. Puis : `VERSION`, ce fichier, commit, `git tag -a vX.Y.Z`, push avec les tags.

Numérotation : X = changement qui oblige à revoir les sites existants, Y = ajout ou évolution visible
(nouveau bloc, nouvelle variante, retouche graphique), Z = correctif sans effet visible voulu.

## 1.1.0 — 10 décembre 2026 (commit f42205d)
- Contrastes WCAG AA : gris secondaire #838383 → #757575 ; rôles Light, Dark et Accent réalignés sur la palette.
- Accessibilité : `styles/a11y.css` (lien d'évitement, focus visible, mouvement réduit).
- Bandeau de cookies : `scripts/consent.js`, `styles/consent.css` (chargés seulement avec Google Analytics).
- Formulaires : envoi réel vers un service configurable (`scripts/form.js`).
- `tokens.css` désormais généré par `factory/tokens.mjs` depuis les variables Figma.

## 1.0.0 — 9 décembre 2026 (commit ca5f403)
- 27 blocs HTML/CSS intégrés et validés bloc par bloc d'après le fichier Figma maître.
