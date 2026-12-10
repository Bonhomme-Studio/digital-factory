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
La première version mise en ligne intègre directement les textes et images de la maquette. Pour rester
économe, la lecture se fait en deux temps : la **structure** de toutes les planches (un appel, ~1 Ko par page),
puis le **contenu** de chaque planche (un appel par page, format compact) ; les images sont téléchargées
en fichiers, sans transiter par la conversation.

### 0. Préparer le fichier Figma (équipe design)

1. Dupliquer le fichier maître ; le renommer au nom du client.
2. Mettre à jour le **tableau de variables** (`01 · Typography`, `02 · Colors`, `03 · Spacing`, `04 · Roles`).
   Ne pas renommer les variables existantes ; une variable ajoutée est reprise telle quelle.
3. Organisation des pages Figma (panneau de gauche) : **Library** (composants) et **01 - DA**, qui contient
   uniquement les planches du site, construites avec les composants de la Library (la page des planches est
   repérée par son numéro en tête ou par « DA »).
4. Dans la page DA, une planche (frame) par page du site et par breakpoint, nommée
   « NN - Nom de la page - Support largeur » : « 01 - Homepage - Desktop 1920 », « 01 - Homepage - Desktop 1440 »,
   « 01 - Homepage - Mobile 375 ». Les planches peuvent être rangées dans une section. Le numéro donne l'ordre
   des pages (01 = accueil), le nom donne la page ; seule la planche la plus large est lue.
5. **Arborescence et fil d'Ariane** : le numéro des planches donne l'arborescence. « 02 - Expertises » est une page
   de premier niveau, « 02.1 - Identité de marque » une page enfant de 02. Le fil d'Ariane (bloc « fil d'arianne » et
   fil du pied de page) est reconstruit à chaque génération d'après cette arborescence (Accueil › Expertises ›
   Identité de marque), quels que soient les textes posés dans la maquette ; les données structurées BreadcrumbList
   suivent le même chemin. Inutile de le tenir à jour dans Figma.
6. **Multilingue** : on duplique les planches et on ajoute le code langue en majuscules dans leur nom, en gardant
   le même numéro : « 01 - Homepage - EN - Desktop 1920 ». Une planche sans code langue est dans la langue par
   défaut du projet (`lang` de project.json, français par défaut) ; si aucune planche ne porte de code langue, le
   site est monolingue. La langue par défaut est publiée à la racine, chaque autre langue dans son dossier (`en/`),
   avec un sélecteur de langue dans le pied de page et les balises `hreflang` qui relient les versions d'une même
   page (même numéro). Toute retouche de mise en page se fait dans chaque langue ; seules les planches modifiées
   sont relues. Titles et descriptions par langue dans seo.json : clé « Nom de page@en ».
7. Une planche ne contient que des **instances des composants**, empilées de haut en bas,
   variantes et éléments masqués réglés via les propriétés du composant. Pas d'instance détachée.

### Génération

1. Claude demande les **cas particuliers** (menu spécial, header/footer sur mesure, bloc absent du
   starter…). Ce qui n'existe pas dans le starter est intégré comme nouveau bloc avant génération.
2. **Variables** : `factory/figma/extract-variables.js` (un appel `use_figma`) → `projects/<slug>/variables.json`,
   puis `node factory/tokens.mjs diff projects/<slug>/variables.json` (écarts au maître ; une variable
   supprimée ou renommée est une alerte).
3. **Structure** : `factory/figma/list-pages.js` (repère la page DA), puis `factory/figma/extract-structure.js`
   sur la page DA, en un seul appel : liste des pages, id des planches, composants, variantes, éléments masqués.
4. **Composants retouchés** : la Library du fichier dupliqué peut avoir été modifiée (marges, espacements,
   typo d'un composant). `node factory/components.mjs keys <slug>` donne les composants utilisés par les
   planches ; `factory/figma/fingerprint-components.js` (MODE `fp`, mêmes KEYS) est lancé sur le maître et sur
   le fichier dupliqué : une empreinte par composant utilisé, tous breakpoints, plus les composants qu'il
   contient (boutons, cartes…), soit quelques centaines d'octets. `node factory/components.mjs diff` liste ceux
   qui diffèrent ; pour eux seuls, MODE `detail` sur les deux fichiers puis `components.mjs detail` donne les
   propriétés modifiées, traduites en surcharges dans `projects/<slug>/overrides.css` (chargé après les blocs,
   ciblé par `data-component` et variante). Une retouche utile à tous les projets se reporte plutôt dans le starter.
5. **Contrôle** : `node factory/check.mjs <slug>` → `projects/<slug>/controle.md`. Sans nouvelle lecture
   Figma, il liste les calques qui ne sont pas des instances (détachés, groupes), les composants inconnus
   du starter, les variantes absentes, l'ordre header/footer et les planches mobiles manquantes. S'il reste
   un point bloquant (❌), la liste est envoyée à l'équipe design pour correction dans Figma avant d'aller plus loin.
6. **Contenus** : `factory/figma/extract-page.js` avec `__FRAME_ID__` = id de la planche, un appel par page
   (en parallèle) → `projects/<slug>/pages/NN-nom.json` (01 = accueil). Format compact (table de chaînes),
   le retour `use_figma` étant limité à 64 Ko.
7. **Images** : `download_assets` sur l'id de chaque bloc contenant des images → fichiers
   `projects/<slug>/images/<imageHash>.<format>`.
8. `node factory/build-site.mjs <slug>` : variante de chaque bloc, éléments masqués retirés, répétitions
   (cartes, questions, étapes, entrées de menu) alignées sur la maquette, chaque texte posé sur l'élément
   HTML qui porte le même texte d'origine au même endroit, chaque image à sa place, `tokens.css` régénéré.
   Rapport : `projects/<slug>/rapport.md`. Sont aussi repris de la maquette : le **mode de couleur** de chaque
   bloc (collection Roles → `data-mode`, fond de page commun si tous les blocs partagent le même mode), les **styles
   de texte** changés sur une instance (ex. Title/L → Title/XL → classe `t-title-xl`) et le nom de page tiré du nom
   de la planche (« 01 - Homepage - Desktop 1920 » → Homepage). **Logotype** : `projects/<slug>/logo.svg` (export SVG
   du calque logo de la Library), intégré en ligne dans l'en-tête et le pied de page, en couleur du mode.
9. FAQ : ouvrir toutes les questions dans Figma (`open=on`) pour que les réponses soient lues.
10. Images : chaque image est publiée en AVIF (WebP en secours) en 640, 1280 et 1920 px de large, sans
   agrandissement, dans une balise `<picture>` dont `sizes` reprend la largeur occupée dans la maquette ;
   dimensions déclarées (pas de décalage au chargement), chargement différé sauf la première image.
   Polices : hébergées avec le site (aucun appel à Google Fonts, conformité RGPD) ; police sous licence du
   client à déposer dans `projects/<slug>/fonts/<famille>-<graisse>.woff2`. Pages en `noindex` tant que
   `project.json` ne contient pas `"indexable": true` (à poser à la mise en production).
   Les originaux restent hors dépôt (`projects/*/images/`, re-téléchargeables) ; les images de moins de
   200 px (pictos de remplissage du maître) sont ignorées.

Mises à jour ultérieures : seules les planches modifiées sont relues (étape 6), puis build et publication.
À défaut de planches, la liste des blocs peut être dictée (« Accueil : header / hero XL / editorial -> M / footer ») :
le site est alors généré avec les contenus de remplissage du starter.

### Référencement

- **Par page** : title, meta description, adresse canonique, balises de partage (Open Graph), données
  structurées JSON-LD générées d'après les blocs (WebSite, Organization ou LocalBusiness, WebPage, fil
  d'Ariane, FAQPage dès qu'un bloc FAQ est présent).
- **Pour le site** : `robots.txt` (indexation interdite en préproduction, ouverte à la mise en production),
  `llms.txt`, `sitemap.xml` (dès que l'adresse de production est connue), favicon, image de partage.
- **Rédaction** : Claude rédige `projects/<slug>/seo.json` à partir des contenus (title ≤ 60 caractères,
  description ≤ 155, textes alternatifs des images d'après leur version 640 px). À défaut : title
  « Page — Client » et premier paragraphe de la page.
- **project.json** : `url` (adresse de production), `description`, `organization` (données schema.org du
  client, ex. `{ "@type": "LocalBusiness", "telephone": "…", "address": { … } }`), `indexable: true` à la mise en production.
- **Fichiers fournis** : `projects/<slug>/favicon.svg` (ou .png) et `share.jpg` (image de partage par défaut,
  sinon la première image de la page).
- **Page 404** : une planche « 404 » dans la page DA, construite avec les composants existants de la Library
  (pas de composant dédié), intégrée comme les autres pages en `404.html`, jamais indexée. Si la planche est
  absente, Claude le signale à Emmanuel avant publication. GitHub Pages ne la sert qu'à la racine du dépôt : elle prend effet
  sur l'hébergement du client.

### Accessibilité

- **Contrastes** : `node factory/tokens.mjs contrast projects/<slug>/variables.json` vérifie, mode de couleur
  par mode, les couples texte/fond, accent/fond et boutons (WCAG AA : 4,5:1 pour le texte, 3:1 pour l'accent).
  Les écarts figurent dans le rapport et sont signalés à l'équipe design (le maître lui-même en compte : texte
  secondaire sur fond clair, accent sur fond sombre).
- **Structure** : chaque page reçoit un `<main>`, un lien d'évitement « Aller au contenu », un seul `h1`
  (le premier titre est promu, les `h1` en trop deviennent des `h2`).
- **Clavier et mouvement** (`styles/a11y.css`) : contour de focus visible sur tout élément interactif,
  animations coupées pour qui les a désactivées dans son système ; FAQ en `<details>` natifs.
- **Audit automatique** : chaque page générée passe l'audit axe-core (WCAG A/AA) ; le résultat figure dans le rapport.
- **Textes alternatifs** : voir Référencement (`seo.json`).

### Formulaires et cookies

- **Avant chaque publication**, le rapport pose deux questions, que Claude soumet à Emmanuel :
  1. si le site contient un formulaire (blocs form ou newsletter) : la mention RGPD sous le formulaire
     est-elle rédigée (finalité, destinataire, durée de conservation, droits, lien vers la politique) et le
     traitement est-il décrit dans les mentions légales ?
  2. le site doit-il utiliser Google Analytics ?
- **Google Analytics** : identifiant dans `project.json` (`"analytics": { "ga4": "G-XXXX" }`). Le build ajoute
  alors le bandeau de cookies (`scripts/consent.js`, `styles/consent.css`) : rien n'est chargé avant le choix,
  « Refuser » aussi simple qu'« Accepter », choix conservé 6 mois, bouton « Gérer les cookies » dans le pied de
  page, lien « En savoir plus » vers la page de mentions ou de confidentialité. Sans identifiant : ni script ni bandeau.
- La vidéo (YouTube, Vimeo) ne se charge qu'au clic et la carte utilise OpenStreetMap : pas de cookie tiers par défaut.

### Liens et envoi des formulaires

- **Liens** : posés dans Figma, soit en prototype (interaction « On click → Navigate to » vers une planche, ou
  « Open link » vers une URL), soit en lien sur un texte. L'extraction des contenus les relève ; le build les place
  sur le bouton ou le lien le plus proche (planche → page du site, URL externe → nouvel onglet). Les entrées de menu
  qui portent le nom d'une page y sont reliées automatiquement. Un lien sans correspondance figure dans le rapport ;
  les boutons sans lien restent en `#`. Les liens se posent sur les planches **Desktop 1920** (seules lues), sur les
  boutons des blocs de la planche et non dans la Library.
- **Contrôle avant publication** : le rapport liste, page par page, chaque bouton ou lien resté sans destination
  (avec une suggestion quand le libellé évoque une page du site), et détaille le **pied de page** lien par lien
  (navigation, mentions légales, confidentialité, réseaux sociaux…), qui doit être entièrement renseigné.
- **Formulaires** : un site statique n'a pas de serveur ; l'envoi passe par un service tiers (Formspree,
  Web3Forms…) ou par le script du client sur son hébergement. Adresse dans `project.json`
  (`"forms": { "endpoint": "https://…" }`) : le build l'applique à tous les formulaires, avec un champ piège
  anti-spam invisible (aucun cookie, pas de reCAPTCHA). Sans adresse, les formulaires n'envoient rien et le
  rapport le signale avant publication.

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

### Versions du starter

- Version courante dans `VERSION`, historique dans `CHANGELOG.md`, avec le commit de chaque version.
- Chaque site généré porte la version utilisée (`<meta name="generator">`, rapport) : on sait toujours de quelle
  base il part. Un site déjà livré ne change pas quand le starter évolue ; il ne reprend une nouvelle version que
  si on le régénère.
- Avant toute nouvelle version : `node factory/test-blocks.mjs` rend les 27 pages de recette à 1440 et 375 px
  dans l'état actuel et dans la dernière version du CHANGELOG, et compare pixel à pixel (seuil 0,5 %, images des
  écarts dans `/tmp/df-test/`). Tout écart doit être voulu et décrit dans le CHANGELOG.

### Limites connues (version 1)

- Image mobile spécifique (cadrage différent sur la planche 375) : non gérée, même image recadrée en CSS.
- Logos clients (vecteurs) : non extraits, à fournir en SVG dans `sites/<slug>/assets/`.
- Fil d'Ariane du footer, vidéo (URL), carte (adresse) : à renseigner à la main.
- Header et footer sur mesure : à intégrer comme nouveaux blocs avant génération.
