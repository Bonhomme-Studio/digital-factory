---
name: bonhomme-digital-factory
description: Génère et publie un site Bonhomme à partir d'un fichier Figma dupliqué du maître « B• Bonhomify - Claude », avec le starter Bonhomme-Studio/digital-factory. Déclenche dès qu'Emmanuel ou l'équipe dit « génère le site à partir de ce fichier », « Digital Factory », « fais le site de [client] depuis Figma », ou colle une URL Figma en demandant un site.
---

# Digital Factory — génération d'un site depuis Figma

Dépôt : `Bonhomme-Studio/digital-factory` (README = procédure de référence, à relire si un doute).
Maître Figma : `gs8DSFxHKC65I0nyNsLBMd`. Entrée : l'URL d'un fichier dupliqué.
Ne pas poser de questions superflues : dérouler, puis répondre très brièvement avec l'URL et les points à traiter.

## Prérequis de la session

- Dépôt cloné avec droit d'écriture : `add_repo` Bonhomme-Studio/digital-factory (accès push), puis `git clone`.
  Sans accès push, les fichiers texte peuvent passer par l'outil GitHub `push_files`, mais pas les images :
  le signaler.
- Connecteur Figma actif. `create_session` sur le fichier dupliqué avant toute lecture ; charger la
  ressource `skill://figma/figma-use/SKILL.md` avant le premier `use_figma`.
- Images : les URL de `download_assets` sont sur `www.figma.com`. Tester un `curl` ; si le proxy refuse
  (403), passer par l'ordinateur connecté (`device_bash` : curl dans un dossier connecté, puis
  `device_stage_files`), sinon générer quand même et lister les images manquantes.

## Déroulé

1. **Slug** : nom du client en kebab-case (ex. `maison-dupont`). Créer `projects/<slug>/project.json`
   (`name`, `figma`, `lang`).
2. **Variables** : exécuter `factory/figma/extract-variables.js` avec `use_figma` → écrire le retour
   dans `projects/<slug>/variables.json`. Puis `node factory/tokens.mjs diff projects/<slug>/variables.json`.
   Signaler toute variable supprimée ou renommée.
3. **Pages** : `factory/figma/list-pages.js` → garder `site: true`. Pour chaque page, en parallèle
   (un message, N appels), `factory/figma/extract-page.js` avec `__PAGE_ID__` remplacé.
   Écrire chaque retour dans `projects/<slug>/pages/NN-<nom>.json` (NN = ordre, 01 = accueil).
   Retirer les commentaires du script avant envoi ; ne rien modifier d'autre.
4. **Images** : pour chaque bloc dont `images` n'est pas vide, `download_assets` sur `block.id` ;
   télécharger chaque `rawImages[]` dont le `imageHash` figure dans l'extraction vers
   `projects/<slug>/images/<imageHash>.<format>`. Ignorer les autres hashs (images internes au composant).
5. **Build** : `npm i` si Playwright manque, puis `node factory/build-site.mjs <slug>`.
6. **Recette** :
   - lire `projects/<slug>/rapport.md` ; traiter chaque ⚠️/❌ (composant absent de `factory/blocks.json`,
     calque détaché, variante approchée, texte non placé) ;
   - capture des pages générées à 1440 et 375 (Playwright) et `get_screenshot` du frame Figma
     correspondant ; comparer et corriger ;
   - une correction de correspondance va dans `factory/blocks.json` (attrs, repeat, hide) et vaut
     pour tous les projets suivants ; un défaut d'un bloc se corrige dans `blocks/` + `styles/`.
7. **Publication** : commit `projects/<slug>` + `sites/<slug>` sur `main`, push. URL :
   `https://bonhomme-studio.github.io/digital-factory/sites/<slug>/` (attendre ~1 min, vérifier HTTP 200).
8. **Réponse** : URL du site, puis 3 à 5 points à traiter au maximum (issus du rapport).

## Règles

- Ne jamais modifier le fichier Figma du client ni le maître (lecture seule).
- Ne pas éditer `sites/<slug>/` à la main : corriger la source et relancer le build.
- Toute nouveauté utile à tous les projets (règle de correspondance, correctif de bloc) est committée
  à part, avec un message explicite, et mentionnée dans la réponse.
- Textes rédigés au nom de Bonhomme : troisième personne, ton soutenu.
