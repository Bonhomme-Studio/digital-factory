---
name: bonhomme-digital-factory
description: Génère et publie un site Bonhomme à partir d'un fichier Figma dupliqué du maître Bonhomify, avec le starter Bonhomme-Studio/digital-factory (« utilise la Digital Factory pour créer un nouveau site avec ce fichier Figma »).
---

# Digital Factory — génération d'un site depuis Figma

Dépôt : `Bonhomme-Studio/digital-factory` (README = procédure de référence). Maître Figma : `gs8DSFxHKC65I0nyNsLBMd`.
Entrée : l'URL d'un fichier dupliqué. Répondre très brièvement ; textes au nom de Bonhomme à la 3e personne, ton soutenu.

Principe : la première version publiée intègre directement les textes et images de la maquette.
Lecture économe : structure de toutes les planches en un appel (~1 Ko/page), puis contenu planche par planche
(format compact) ; images en fichiers. Ne jamais lire une planche deux fois sans raison.

## Prérequis

- `add_repo` Bonhomme-Studio/digital-factory (accès push), clone, `npm i` si Playwright manque.
- Figma : `create_session` sur le fichier, ressource `skill://figma/figma-use/SKILL.md` avant le premier `use_figma`.
  Scripts : retirer les commentaires, remplacer `__PAGE_ID__`/`__FRAME_ID__`, ne rien changer d'autre.
- `www.figma.com` doit être joignable (images) ; sinon le signaler.

## Génération

1. Si la page DA n'a pas de planche « 404 » (construite avec les composants existants), le signaler à Emmanuel.
   Demander à Emmanuel, en une question, les **cas particuliers** (menu spécial, header/footer sur mesure,
   bloc absent du starter). Un bloc absent s'intègre d'abord dans le starter (bloc par bloc, recette, validation).
2. Slug kebab-case ; `projects/<slug>/project.json` (`name`, `figma`, `lang`).
3. `factory/figma/extract-variables.js` → `projects/<slug>/variables.json` ; `node factory/tokens.mjs diff …` ;
   signaler variables supprimées/renommées ; `node factory/tokens.mjs contrast …` et signaler les contrastes insuffisants.
4. Fichier Figma : page « Library » + page « 01 - DA » avec les planches du site, nommées
   « NN - Nom - Desktop 1920 / Desktop 1440 / Mobile 375 » (numéro = ordre, 01 = accueil). Multilingue : code langue
   en majuscules dans le nom (« 01 - Homepage - EN - Desktop 1920 ») ; sans code = langue par défaut ; aucun code = site monolingue.
   Arborescence : « 02.1 - Nom » = enfant de « 02 » ; le fil d'Ariane est reconstruit au build (vérifier le chemin dans le rapport).
   Recopier `n` et `lang` de la structure dans chaque fichier de page (nom : NN-<nom>[-<lang>].json).
   `factory/figma/list-pages.js` → id de la page DA ; `factory/figma/extract-structure.js` sur cette page (un appel)
   → pages, ordre, id des planches.
5. Composants retouchés : `node factory/components.mjs keys <slug>` → KEYS ; `factory/figma/fingerprint-components.js`
   (MODE `fp`) sur le maître puis sur le fichier dupliqué ; `node factory/components.mjs diff` ; pour les seuls
   composants modifiés, MODE `detail` sur les deux fichiers et `components.mjs detail` ; écrire les surcharges dans
   `projects/<slug>/overrides.css` (sélecteurs `[data-component=…][data-size=…]`, valeurs en tokens si possible).
6. `node factory/check.mjs <slug>` (aucune lecture Figma) ; s'il reste un ❌, envoyer la liste de `controle.md`
   à Emmanuel et s'arrêter jusqu'à correction du fichier.
7. `factory/figma/extract-page.js` avec `__FRAME_ID__` = id de chaque planche (appels en parallèle)
   → `projects/<slug>/pages/NN-<nom>.json` (ordre de la structure, champ `page` = nom de la page, 01 = accueil).
8. Images : `download_assets` sur chaque `block.id` ayant des images ; `curl` des `rawImages` dont le hash
   figure dans l'extraction → `projects/<slug>/images/<imageHash>.<format>`.
9. `node factory/build-site.mjs <slug>` ; recette : rapport (composant inconnu, calque détaché, variante approchée,
   texte non placé) + captures 1440/375 comparées à `get_screenshot` des planches.
   Correspondances → `factory/blocks.json` ; défauts de bloc → `blocks/` + `styles/` (commits séparés).
10. Référencement : rédiger `projects/<slug>/seo.json` (`pages` : title ≤ 60 car. et description ≤ 155 par page,
   au ton de la marque ; `images` : texte alternatif par imageHash, d'après la version 640 px), compléter
   `project.json` (`description`, `organization`, `url` si connue), rebuild. Signaler favicon ou planche 404 absents.
11. Publier ; répondre : URL + 3 à 5 points à traiter au maximum.

Mises à jour : ne relire que les planches modifiées (étape 7), rebuild, publier.

Polices : hébergées avec le site ; police sous licence → `projects/<slug>/fonts/`. Pages en `noindex` tant que
`project.json` n'a pas `"indexable": true` (mise en production).

## Avant chaque publication

Poser à Emmanuel les questions de la section « Avant publication » du rapport, et attendre sa réponse :
- formulaire présent → la mention RGPD sous le formulaire est-elle rédigée, et le traitement décrit dans les mentions légales ?
- boutons et liens sans destination (rapport, page par page) : les lister à Emmanuel, en insistant sur le pied de page
  (chaque lien doit mener quelque part) ; proposer les suggestions du rapport à valider.
- formulaire sans adresse d'envoi → demander le service (`project.json` → `forms.endpoint`).
- Google Analytics ? Si oui : demander l'identifiant G-XXXX, le poser dans `project.json` (`analytics.ga4`), rebuild
  (bandeau de cookies ajouté automatiquement).

## Publication

Commit `projects/<slug>` + `sites/<slug>` sur `main`, push. Pas de nouveau dépôt.
URL : `https://bonhomme-studio.github.io/digital-factory/sites/<slug>/` (vérifier HTTP 200 après ~1 min).

## Évolution du starter

Toute modification de `blocks/`, `styles/` ou `scripts/` : `node factory/test-blocks.mjs` (écarts voulus seulement),
mise à jour de `VERSION` et `CHANGELOG.md` (avec le commit de la version), commit, push.

## Règles

- Lecture seule sur le Figma client et le maître.
- Ne jamais éditer `sites/<slug>/` à la main : corriger la source et relancer le build.
