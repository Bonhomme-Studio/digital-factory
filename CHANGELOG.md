# Starter Bonhomme — versions

Chaque site généré note la version du starter utilisée (`<meta name="generator">` et rapport). Avant toute
nouvelle version : `node factory/test-blocks.mjs` compare les 27 blocs à la version précédente (1440 et 375 px) ;
tout écart doit être voulu et décrit ici. Puis : `VERSION`, ce fichier, commit, `git tag -a vX.Y.Z`, push avec les tags.

Numérotation : X = changement qui oblige à revoir les sites existants, Y = ajout ou évolution visible
(nouveau bloc, nouvelle variante, retouche graphique), Z = correctif sans effet visible voulu.

## 1.2.4 — 11 décembre 2026
- Images : retour sur 1.2.3 (le débord d'1 px aggravait le défaut sur iPhone). La cause du filet clair à droite
  ou en bas : Safari mélange le fond gris du cadre aux bords lissés de l'image. Le cadre perd son fond dès
  qu'il contient une image (`:has(img)`, `base.css`) ; l'image reprend `inset: 0`. Seul écart de `test-blocks` :
  la carte à 375 px (tuiles OpenStreetMap injoignables ici), sans lien. Report dans `sites/test-1`.

## 1.2.3 — 11 décembre 2026
- Images : dans les cadres à ratio fixe, l'image déborde d'1 px de chaque côté, rognée par le cadre
  (`overflow: hidden`, `base.css`). Sur mobile, quand la largeur du cadre tombait entre deux pixels, un filet
  du fond restait visible sur un bord. Aucun écart dans `test-blocks`. Report dans `sites/test-1`.

## 1.2.2 — 10 décembre 2026
- Images (suite de 1.2.1) : dans les cadres à ratio fixe (hero, editorial, figures, images, latest, plp,
  navigation), l'image est posée en absolu sur tout le cadre (`base.css`). Safari ne résolvait pas
  `height: 100%` sur une hauteur issue d'`aspect-ratio` : l'image restait calée en haut avec un vide dessous
  quand le ratio mobile différait. Aucun écart dans `test-blocks`. Report dans `sites/test-1`.

## 1.2.1 — 10 décembre 2026
- Images : `picture { display: contents; }` dans `base.css`. Les images générées sont enveloppées dans un
  `<picture>` (AVIF/WebP) ; sur mobile, en particulier Safari, l'image gardait alors son propre ratio, calée en
  haut à gauche avec un vide dessous quand le conteneur avait un autre ratio. Elle remplit désormais son
  conteneur (`height: 100%` + `object-fit: cover`). Aucun écart dans `test-blocks`. Report dans `sites/test-1`.

## 1.2.0 — 10 décembre 2026 (commit 7723e3b)
- Header : menu ouvert par le burger (Figma › Header footer › Menu) — panneau à gauche sur 10 colonnes,
  pleine hauteur, fond assombri ; entrées principales reprises de la navigation du header, liens secondaires
  (2 colonnes dès 1024 px), lien newsletter, copyright. Fermeture par la croix, Échap, un clic sur le fond ou
  un lien. `styles/blocks/menu.css`, `scripts/menu.js`, balisage `<dialog class="menu">` dans le header.
- Recette header : libellés précisant quand le burger est visible (seul écart de `test-blocks`, voulu).

## 1.1.0 — 10 décembre 2026 (commit f42205d)
- Contrastes WCAG AA : gris secondaire #838383 → #757575 ; rôles Light, Dark et Accent réalignés sur la palette.
- Accessibilité : `styles/a11y.css` (lien d'évitement, focus visible, mouvement réduit).
- Bandeau de cookies : `scripts/consent.js`, `styles/consent.css` (chargés seulement avec Google Analytics).
- Formulaires : envoi réel vers un service configurable (`scripts/form.js`).
- `tokens.css` désormais généré par `factory/tokens.mjs` depuis les variables Figma.

## 1.0.0 — 9 décembre 2026 (commit ca5f403)
- 27 blocs HTML/CSS intégrés et validés bloc par bloc d'après le fichier Figma maître.
