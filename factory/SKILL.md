---
name: bonhomme-digital-factory
description: Génère et publie un site Bonhomme à partir d'un fichier Figma dupliqué du maître Bonhomify, avec le starter Bonhomme-Studio/digital-factory (« utilise la Digital Factory pour créer un nouveau site avec ce fichier Figma »).
---

# Digital Factory — génération d'un site depuis Figma

Dépôt : `Bonhomme-Studio/digital-factory` (README = procédure de référence). Maître Figma : `gs8DSFxHKC65I0nyNsLBMd`.
Entrée : l'URL d'un fichier dupliqué. Répondre très brièvement ; textes au nom de Bonhomme à la 3e personne, ton soutenu.

Principe d'économie : la **structure** se lit dans Figma sans les contenus (~1 Ko/page) ; les **contenus**
(tous nouveaux, le maître est en lorem ipsum) ne sont lus qu'une fois, en phase 2. Ne jamais lire une page
complète « pour voir » : `extract-structure.js` suffit pour tout ce qui n'est pas du contenu.

## Prérequis

- `add_repo` Bonhomme-Studio/digital-factory (accès push), clone, `npm i` si Playwright manque.
- Figma : `create_session` sur le fichier, ressource `skill://figma/figma-use/SKILL.md` avant le premier `use_figma`.
  Scripts : retirer les commentaires, remplacer `__PAGE_ID__`/`__FRAME_ID__`, ne rien changer d'autre.
- `www.figma.com` doit être joignable (images) ; sinon le signaler.

## Phase 1 — structure et première intégration

1. Demander à Emmanuel, en une question, les **cas particuliers** (menu spécial, header/footer sur mesure,
   bloc absent du starter). Un bloc absent s'intègre d'abord dans le starter (bloc par bloc, recette, validation).
2. Slug kebab-case ; `projects/<slug>/project.json` (`name`, `figma`, `lang`).
3. `factory/figma/extract-variables.js` → `projects/<slug>/variables.json` ; `node factory/tokens.mjs diff …` ;
   signaler variables supprimées/renommées.
4. Fichier Figma : page « Library » (composants) + page « DA » (ex. « 01 · DA ») avec les planches du site.
   `factory/figma/list-pages.js` → id de la page DA ; `factory/figma/extract-structure.js` sur cette page, un seul appel
   → écrire chaque entrée de `pages` dans `projects/<slug>/pages/NN-<nom>.json` (ordre du retour, 01 = accueil).
5. `node factory/build-site.mjs <slug>` ; vérifier le rapport (composant inconnu, calque détaché, variante approchée).
6. Publier (voir plus bas) ; répondre : URL + points à traiter.

## Phase 2 — contenus (sur demande, quand les contenus sont posés dans Figma)

1. `factory/figma/extract-page.js` avec `__FRAME_ID__` = `frame.id` de la structure, un appel par page → remplace `pages/NN-<nom>.json` (format compact, limite 64 Ko).
2. Images : `download_assets` sur chaque `block.id` ayant des images ; `curl` des `rawImages` dont le hash
   figure dans l'extraction → `projects/<slug>/images/<imageHash>.<format>`.
3. Build ; recette : rapport + captures 1440/375 comparées à `get_screenshot` du frame.
   Correspondances → `factory/blocks.json` ; défauts de bloc → `blocks/` + `styles/` (commits séparés).

## Publication

Commit `projects/<slug>` + `sites/<slug>` sur `main`, push. Pas de nouveau dépôt.
URL : `https://bonhomme-studio.github.io/digital-factory/sites/<slug>/` (vérifier HTTP 200 après ~1 min).

## Règles

- Lecture seule sur le Figma client et le maître.
- Ne jamais éditer `sites/<slug>/` à la main : corriger la source et relancer le build.
