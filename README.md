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

Requête type : « Utilise la Digital Factory pour créer un nouveau site avec ce fichier Figma : <url> ».
Le process sépare la **structure** (peu coûteuse) du **contenu** (le seul poste lourd), afin de
valider la mise en page en ligne avant que les contenus définitifs n'existent.

### 0. Préparer le fichier Figma (équipe design)

1. Dupliquer le fichier maître ; le renommer au nom du client.
2. Mettre à jour le **tableau de variables** (`01 · Typography`, `02 · Colors`, `03 · Spacing`, `04 · Roles`).
   Ne pas renommer les variables existantes ; une variable ajoutée est reprise telle quelle.
3. Organisation des pages Figma (panneau de gauche) : **Library** (composants, ne pas modifier) et
   **01 · DA**, qui contient uniquement les planches du site, construites avec les composants de la Library.
4. Dans la page DA, une planche (frame) par page du site et par breakpoint. Les planches d'une même
   page portent le même nom suivi de la largeur (« Accueil - 1920 », « Accueil - 375 ») ou sont rangées
   dans une même section. Seule la plus large est lue. Ordre des pages = position sur le canevas,
   de gauche à droite ; la première est l'accueil.
5. Une planche ne contient que des **instances des composants**, empilées de haut en bas,
   variantes et éléments masqués réglés via les propriétés du composant. Pas d'instance détachée.

### Phase 1 — Structure et première intégration

1. Claude demande les **cas particuliers** (menu spécial, header/footer sur mesure, bloc absent du
   starter…). Ce qui n'existe pas dans le starter est intégré comme nouveau bloc avant génération.
2. **Variables** : `factory/figma/extract-variables.js` (un appel `use_figma`) → `projects/<slug>/variables.json`,
   puis `node factory/tokens.mjs diff projects/<slug>/variables.json` (écarts au maître ; une variable
   supprimée ou renommée est une alerte).
3. **Structure** : `factory/figma/list-pages.js` (repère la page DA), puis `factory/figma/extract-structure.js`
   sur la page DA, en un seul appel → un fichier `projects/<slug>/pages/NN-nom.json` par page du site. Ne lit que composants, variantes et éléments
   masqués : environ 1 Ko par page. À défaut, la liste des blocs peut être dictée
   (« Accueil : header / hero XL / editorial -> M / footer ») et transcrite au même format.
4. `node factory/build-site.mjs <slug>` → site complet avec les contenus de remplissage du starter.
5. Publication (voir plus bas) : la mise en page est validable en ligne.

### Phase 2 — Contenus

Les textes du maître étant du lorem ipsum, tous les textes sont nouveaux : c'est le poste lourd,
traité une seule fois, page par page, quand les contenus sont posés dans Figma.

1. `factory/figma/extract-page.js` avec `__FRAME_ID__` = id de la planche (`frame.id` du fichier de structure),
   un appel par page → remplace `projects/<slug>/pages/NN-nom.json`.
   Format compact (table de chaînes) car le retour `use_figma` est limité à 64 Ko.
2. Images : `download_assets` sur l'id de chaque bloc contenant des images → fichiers
   `projects/<slug>/images/<imageHash>.<format>` (téléchargés directement, sans transiter par la conversation).
3. `node factory/build-site.mjs <slug>` : chaque texte Figma est posé sur l'élément HTML qui porte le
   même texte d'origine au même endroit, chaque image remplace la plus proche, les répétitions
   (cartes, questions, étapes, entrées de menu) suivent la maquette. Rapport : `projects/<slug>/rapport.md`.
4. FAQ : ouvrir toutes les questions dans Figma (`open=on`) pour que les réponses soient lues.

### Recette

- Lire le rapport : chaque ⚠️ ou « non placé » est à traiter.
- Comparer chaque page générée (1440 et 375) à la capture Figma du frame.
- Corriger à la source : Figma pour un contenu, `factory/blocks.json` pour une correspondance de
  variante, `blocks/` + `styles/` pour un défaut du starter. Ne jamais éditer `sites/<slug>/` à la main.

### Publication

Commit de `projects/<slug>/` et `sites/<slug>/` sur `main` : GitHub Pages publie
`https://bonhomme-studio.github.io/digital-factory/sites/<slug>/` en une à deux minutes. Pas de
nouveau dépôt par projet ; un site livré peut ensuite être déplacé dans un dépôt dédié (domaine client).

Prérequis de l'environnement Claude : GitHub connecté (connecteur activé dans les paramètres de
l'organisation, compte Bonhomme-Studio relié) et domaine `www.figma.com` autorisé
(Paramètres de l'organisation → Fonctionnalités → Exécution de code).

### Limites connues (version 1)

- Logos clients (vecteurs) : non extraits, à fournir en SVG dans `sites/<slug>/assets/`.
- Liens des CTA : `#` par défaut, hors entrées de menu et fil d'Ariane portant le nom d'une page.
- Fil d'Ariane du footer, vidéo (URL), carte (adresse), formulaires (destination) : à renseigner à la main.
- Header et footer sur mesure : à intégrer comme nouveaux blocs avant génération.
