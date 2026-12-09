# Bonhomme · Digital Factory

Starter HTML/CSS des sites Bonhomme, généré depuis le fichier Figma maître « B• Bonhomify - Claude »
(https://www.figma.com/design/gs8DSFxHKC65I0nyNsLBMd), et procédure qui transforme un fichier Figma
dupliqué en site publié sur GitHub Pages, sans intervention d'un développeur.

- Recette des blocs : https://bonhomme-studio.github.io/digital-factory/
- Sites générés : `https://bonhomme-studio.github.io/digital-factory/sites/<slug>/`

## Contenu du dépôt

| Dossier | Rôle |
|---|---|
| `styles/tokens.css` | Variables Figma (couleurs, rôles, typo, grille, espacements). Régénéré pour chaque projet. |
| `styles/base.css` | Reset, styles de texte Figma, tailles de conteneur (`data-size`). |
| `styles/blocks/*.css`, `styles/atoms/*.css` | Un fichier par bloc et par atome. |
| `blocks/*.html` | Page de recette de chaque bloc, toutes variantes. Sert aussi de gabarit à la génération. |
| `scripts/` | Comportements (sliders, formulaires, vidéo, carte…). |
| `factory/` | Outillage de génération (voir ci-dessous). |
| `projects/<slug>/` | Sources d'un site client : extraction Figma, images, rapport. |
| `sites/<slug>/` | Site client généré et publié. |

Conventions : `data-component` = nom du composant Figma, `data-element` = nom de l'élément ;
modes de couleur via `data-mode="neutral|light|dark|accent"`. Intégration bloc par bloc, recette
puis validation avant le bloc suivant.

---

## Générer un site à partir d'un fichier Figma dupliqué

La procédure est conçue pour être déroulée par Claude (skill « Digital Factory »). Il suffit de lui
donner l'URL du fichier dupliqué : « Génère le site à partir de ce fichier : <url> ».

### 0. Préparer le fichier Figma (équipe design)

1. Dupliquer le fichier maître ; le renommer au nom du client.
2. Modifier les **variables** (collections `01 · Typography`, `02 · Colors`, `03 · Spacing`, `04 · Roles`) :
   couleurs, familles de polices, tailles, espacements. Ne pas renommer les variables existantes ;
   toute variable ajoutée est reprise telle quelle dans le CSS.
3. Créer **une page Figma par page du site**, dans l'ordre du menu. La première page de site devient
   la page d'accueil (`index.html`), les suivantes prennent le nom de la page (`Le studio` → `le-studio.html`).
   Pages ignorées : nom commençant par `_`, `---`, `Cover`, ou contenant `Library`.
4. Dans chaque page, un **frame par breakpoint** (1920, 1440, 375). Le contenu est lu dans le frame
   **le plus large** ; les autres servent à la recette visuelle.
5. Le frame ne contient que des **instances des composants du maître**, empilées de haut en bas
   (header en premier, footer en dernier). Pas de détachement d'instance : un calque détaché est ignoré
   et signalé dans le rapport.
6. Contenus : remplacer les textes et les images directement dans les instances ; afficher ou masquer
   les éléments avec les propriétés du composant (sur-titre, CTA, notes…), choisir les variantes
   (taille, style, orientation, mode).
7. FAQ : ouvrir toutes les questions (variante `open=on`) pour que leurs réponses soient lues.
8. Les entrées du header dont le libellé correspond au nom d'une page deviennent des liens vers cette page.

### 1. Lire le fichier

Avec le connecteur Figma (`use_figma`, lecture seule) :

- `factory/figma/extract-variables.js` → `projects/<slug>/variables.json`
- `factory/figma/list-pages.js` → liste des pages du site
- `factory/figma/extract-page.js` (un appel par page, en parallèle, `__PAGE_ID__` remplacé)
  → `projects/<slug>/pages/NN-nom.json`
- `projects/<slug>/project.json` : `{ "name": "…", "figma": "<url>", "lang": "fr" }`

### 2. Comparer les variables au maître et régénérer les tokens

```sh
node factory/tokens.mjs diff projects/<slug>/variables.json   # écarts au maître
```

Le rapport liste les variables modifiées, ajoutées et supprimées. Une variable supprimée ou renommée
est un signal d'alerte : le CSS des blocs peut en dépendre. `factory/master/variables.json` est la
référence ; le rafraîchir (même script, sur le maître) à chaque évolution du fichier maître.

### 3. Récupérer les images

Pour chaque bloc qui contient des images (`images` non vide dans l'extraction), l'outil Figma
`download_assets` sur l'id du bloc renvoie les images d'origine avec leur `imageHash`. Elles sont
enregistrées sous `projects/<slug>/images/<imageHash>.<format>`.

> Les URL d'images Figma sont servies par `www.figma.com`. L'environnement de Claude doit être
> autorisé à joindre ce domaine (réglages réseau de l'organisation Claude), ou les images sont
> téléchargées via l'ordinateur connecté. Une image manquante laisse le visuel de substitution et
> est signalée dans le rapport.

### 4. Assembler le site

```sh
node factory/build-site.mjs <slug>
```

Pour chaque page et chaque bloc :

1. le bloc Figma est identifié par le nom de son composant (table `factory/blocks.json`) ;
2. le gabarit `blocks/<bloc>.html` est ouvert dans Chrome à la largeur de la maquette et la variante
   correspondante est retenue (`size`, `style`, `orientation`…) ;
3. les éléments masqués dans Figma (propriétés booléennes) sont retirés, le nombre d'éléments
   répétés (cartes, questions, étapes, entrées de menu…) est aligné sur la maquette ;
4. chaque texte Figma est posé sur l'élément HTML qui porte le même texte d'origine, au même endroit ;
   chaque image Figma remplace l'image la plus proche ;
5. `tokens.css` est généré depuis les variables, les polices Google Fonts sont chargées d'après
   les familles déclarées.

Sortie : `sites/<slug>/` (pages, styles, scripts, assets) et `projects/<slug>/rapport.md`, qui
liste bloc par bloc les textes et images placés, les variantes approchées et tout ce qui n'a pu être placé.

### 5. Recette

- Lire le rapport : chaque ⚠️ ou ligne « non placé » est à traiter (calque détaché, composant inconnu,
  texte sans correspondance).
- Comparer chaque page générée (capture 1920 et 375) à la capture Figma du frame correspondant.
- Corriger à la source : dans Figma pour un contenu, dans `factory/blocks.json` pour une
  correspondance de variante, dans le bloc HTML/CSS pour un défaut du starter.

### 6. Publier

Commit de `projects/<slug>/` et `sites/<slug>/` sur `main` : GitHub Pages publie le site à
`https://bonhomme-studio.github.io/digital-factory/sites/<slug>/` en une à deux minutes.
Un site livré peut ensuite être déplacé dans un dépôt dédié (domaine du client).

### Limites connues (version 1)

- Logos clients (vecteurs) : non extraits, à fournir en SVG dans `sites/<slug>/assets/`.
- Liens des CTA : `#` par défaut, hors entrées de menu et fil d'Ariane portant le nom d'une page.
- Fil d'Ariane du footer, vidéo (URL), carte (adresse), formulaires (destination) : à renseigner à la main.
- Header et footer sur mesure : à intégrer comme nouveaux blocs avant génération.
