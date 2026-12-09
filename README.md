# Bonhomme · Digital Factory

Starter HTML/CSS des sites Bonhomme, généré depuis le fichier Figma maître « B• Bonhomify - Claude ».

- `styles/tokens.css` — variables Figma (couleurs, rôles, typo, grille, espacements). Régénéré à chaque projet.
- `styles/base.css` — reset, styles de texte Figma, tailles de conteneur (`data-size`).
- `styles/blocks/*.css` — un fichier par bloc.
- `blocks/*.html` — page de recette de chaque bloc, toutes variantes.

Méthode : intégration bloc par bloc, recette puis validation avant le bloc suivant.

Conventions : `data-component` = nom du composant Figma, `data-element` = nom de l'élément ; modes de couleur via `data-mode="neutral|light|dark|accent"`.
