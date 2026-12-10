#!/usr/bin/env node
// Digital Factory — assemble un site à partir des extractions Figma.
//
//   node factory/build-site.mjs <slug>
//
// Entrées (projects/<slug>/) :
//   project.json            { "name": "Nom du client", "figma": "<url>", "lang": "fr" }
//   variables.json          retour de factory/figma/extract-variables.js
//   pages/NN-nom.json       retour de factory/figma/extract-page.js (un fichier par page)
//   images/<hash>.<ext>     images téléchargées (download_assets → curl)
// Sortie : sites/<slug>/ (pages HTML, styles, scripts, assets) + projects/<slug>/rapport.md
//
// Principe : pour chaque bloc Figma, le gabarit HTML du starter (blocks/*.html) est
// ouvert dans Chrome à la largeur de la maquette ; la variante correspondante est
// choisie, les répétitions ajustées, puis chaque texte et chaque image Figma est
// replacé sur l'élément HTML qui porte le même texte d'origine, au même endroit.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import os from 'node:os';
import { execSync } from 'node:child_process';
import { build as buildTokens, load, fontFamilies, contrast } from './tokens.mjs';
import { loadSeo, pageMeta, jsonLd, headTags, siteFiles } from './seo.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const slugify = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function getChromium() {
  for (const p of ['playwright', '/opt/npm-tools/node_modules/playwright/index.mjs']) {
    try { return (await import(p)).chromium; } catch {}
  }
  throw new Error('Playwright introuvable : npm i -D playwright');
}

const slug = process.argv[2];
if (!slug) { console.error('usage : node factory/build-site.mjs <slug>'); process.exit(1); }
const PROJ = path.join(ROOT, 'projects', slug);
const OUT = path.join(ROOT, 'sites', slug);
const project = fs.existsSync(path.join(PROJ, 'project.json')) ? load(path.join(PROJ, 'project.json')) : { name: slug };
const blocksCfg = load(path.join(HERE, 'blocks.json'));
const variables = load(path.join(PROJ, 'variables.json'));
const pageFiles = fs.readdirSync(path.join(PROJ, 'pages')).filter(f => f.endsWith('.json')).sort();
// Format compact de extract-page.js (table de chaînes, tableaux) → objets
function expand(page) {
  // Format structure (extract-structure.js) : [id, composant, "prop=val, …", [masqués]]
  if (Array.isArray(page.blocks) && Array.isArray(page.blocks[0])) {
    page.blocks = page.blocks.map(([id, set, variant, hidden]) => {
      if (set.startsWith('!')) return { name: set.slice(1), type: variant, skipped: true };
      const v = {};
      for (const part of String(variant).split(',')) { const i = part.indexOf('='); if (i > 0) v[part.slice(0, i).trim()] = part.slice(i + 1).trim(); }
      return { id, set, variant: v, booleans: Object.fromEntries((hidden || []).map(h => [h, false])), texts: [], images: [], structureOnly: true };
    });
    return page;
  }
  if (!page.strings) return page;
  const S = page.strings;
  for (const b of page.blocks || []) {
    if (b.texts) b.texts = b.texts.map(a => {
      if (!Array.isArray(a)) return a;
      const o = { t: S[a[0]], x: a[1], y: a[2], w: a[3], h: a[4] };
      if (a.length > 5 && a[5] >= 0) o.d = S[a[5]];
      if (a.length > 6) o.style = S[a[6]];
      return o;
    });
    if (b.images) b.images = b.images.map(a => Array.isArray(a) ? { hash: a[0], x: a[1], y: a[2], w: a[3], h: a[4] } : a);
    if (b.links) b.links = b.links.map(a => Array.isArray(a) ? { x: a[0], y: a[1], w: a[2], h: a[3], to: a[4] } : a);
  }
  return page;
}
// Extraction par planche (__FRAME_ID__) : extract-page.js renvoie le nom de la page Figma (« 01 - DA »),
// commun à toutes les planches. Le nom et la langue de la page du site viennent alors du nom de la planche
// (« 01 - Homepage - EN - Desktop 1920 » → Homepage, en), selon les règles d'extract-structure.js.
function fromFrameName(page) {
  const fname = page.frame && page.frame.name;
  if (!fname || !/^\s*\d+\s*[-–—.)_]/.test(fname)) return page;
  let name = fname;
  const lm = name.match(/(?:^|[\s\-–—_/|·:])(FR|EN|DE|IT|ES|PT|NL|ZH|JA|KO|AR|RU)(?=$|[\s\-–—_/|·:])/);
  if (lm) name = name.replace(lm[0], ' ');
  name = name.replace(/[\s\-–—_/|·:]*\(?\b(1920|1440|1280|1024|768|390|375|360|desktop|tablet|mobile)\b\)?[\s\-–—_/|·:]*/gi, ' ').trim()
    .replace(/[\s\-–—_/|·:]+$/, '').replace(/\s*[\-–—]\s*[\-–—]\s*/g, ' - ').trim();
  const num = (name.match(/^(\d+)\s*[-–—.)_]\s*/) || [])[1];
  name = name.replace(/^\d+\s*[-–—.)_]\s*/, '').trim();
  return { ...page, page: name || page.page, ...(num && page.n == null ? { n: +num } : {}), ...(lm && !page.lang ? { lang: lm[1].toLowerCase() } : {}) };
}
const pages = pageFiles.map(f => fromFrameName(expand(load(path.join(PROJ, 'pages', f))))).filter(p => p.blocks && p.blocks.length);
const imagesDir = path.join(PROJ, 'images');
const images = fs.existsSync(imagesDir) ? fs.readdirSync(imagesDir) : [];
const report = [`# Rapport de génération — ${project.name}`, '', `Généré le ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`, ''];

// 1. Copie du starter -------------------------------------------------------------
fs.rmSync(OUT, { recursive: true, force: true });
const copy = (from, to, filter = () => true) => fs.cpSync(path.join(ROOT, from), path.join(OUT, to), { recursive: true, filter });
copy('styles', 'styles', src => !src.includes(`${path.sep}dev`));
copy('scripts', 'scripts', src => !src.endsWith('grid-overlay.js'));
copy('assets', 'assets');
// Logotype du client : projects/<slug>/logo.svg (export SVG du calque logo de la Library), intégré en ligne
// dans l'en-tête et le pied de page, couleurs remplacées par currentColor pour suivre le mode (data-mode).
const logoFile = path.join(PROJ, 'logo.svg');
const logoSvg = fs.existsSync(logoFile) ? (() => {
  let svg = fs.readFileSync(logoFile, 'utf8').replace(/<\?xml[^>]*>\s*/, '');
  const vb = (svg.match(/viewBox="([^"]+)"/) || [])[1] || '0 0 100 40';
  const [, , vw, vh] = vb.split(/\s+/).map(Number);
  svg = svg.replace(/<svg[^>]*>/, `<svg class="logo-svg" role="img" aria-label="Accueil" width="${Math.round(vw)}" height="${Math.round(vh)}" viewBox="${vb}" fill="none" xmlns="http://www.w3.org/2000/svg">`)
    .replace(/\s(fill|stroke)="(?!none)[^"]*"/g, ' $1="currentColor"').replace(/\sid="[^"]*"/g, m => /clip|mask|grad/i.test(m) ? m : '');
  return svg;
})() : null;
fs.writeFileSync(path.join(OUT, 'styles/tokens.css'), buildTokens(variables));
// Surcharges du projet (composants retouchés dans la Library du fichier dupliqué) : chargées en dernier.
const hasOverrides = fs.existsSync(path.join(PROJ, 'overrides.css'));
if (hasOverrides) fs.copyFileSync(path.join(PROJ, 'overrides.css'), path.join(OUT, 'styles/project.css'));
fs.mkdirSync(path.join(OUT, 'assets/img'), { recursive: true });

// Images responsives : AVIF (WebP en secours) en 640, 1280 et 1920 px de large, sans agrandissement.
// Les originaux restent dans projects/<slug>/images/ et ne sont pas publiés.
const WIDTHS = [640, 1280, 1920];
const variants = {};
{
  let sharp = null;
  try { sharp = (await import('sharp')).default; } catch { console.warn('sharp absent : images publiées sans optimisation (npm i)'); }
  for (const f of images) {
    const hash = f.replace(/\.[^.]+$/, '');
    const src = path.join(imagesDir, f);
    if (!sharp) { fs.copyFileSync(src, path.join(OUT, 'assets/img', f)); continue; }
    const meta = await sharp(src).metadata();
    if (meta.width < 200) { variants[hash] = { widths: [meta.width], ratio: meta.height / meta.width }; continue; }
    const widths = WIDTHS.filter(w => w < meta.width);
    if (!widths.length || meta.width < WIDTHS[WIDTHS.length - 1]) widths.push(Math.min(meta.width, WIDTHS[WIDTHS.length - 1]));
    const uniq = [...new Set(widths)].sort((a, b) => a - b);
    for (const w of uniq) {
      const img = sharp(src).resize({ width: w, withoutEnlargement: true });
      await img.clone().avif({ quality: 55, effort: 4 }).toFile(path.join(OUT, 'assets/img', `${hash}-${w}.avif`));
      await img.clone().webp({ quality: 78 }).toFile(path.join(OUT, 'assets/img', `${hash}-${w}.webp`));
    }
    variants[hash] = { widths: uniq, ratio: meta.height / meta.width };
  }
}
function pictureFor(imgTag, isFirst) {
  const m = imgTag.match(/src="assets\/img\/([0-9a-f]+)\.[a-z]+"/);
  if (!m || !variants[m[1]]) return imgTag;
  const { widths, ratio } = variants[m[1]];
  const vw = (imgTag.match(/data-vw="(\d+)"/) || [])[1] || '100';
  const sizes = `(min-width: 1024px) ${vw}vw, 100vw`;
  const set = ext => widths.map(w => `assets/img/${m[1]}-${w}.${ext} ${w}w`).join(', ');
  const mid = widths.find(w => w >= 1280) || widths[widths.length - 1];
  const w0 = widths[widths.length - 1];
  const alt = seoCtx.seo.images[m[1]];
  if (alt === undefined) missingAlt++;
  imgTag = imgTag.replace(/\salt="[^"]*"/, '').replace(/^<img/, `<img alt="${String(alt || '').replace(/"/g, '&quot;')}"`);
  let tag = imgTag.replace(/\s(src|srcset|sizes|data-vw|loading|width|height|fetchpriority|decoding)="[^"]*"/g, '');
  tag = tag.replace(/^<img/, `<img src="assets/img/${m[1]}-${mid}.webp" width="${w0}" height="${Math.round(w0 * ratio)}" sizes="${sizes}" decoding="async" ${isFirst ? 'fetchpriority="high"' : 'loading="lazy"'}`);
  return `<picture><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><source type="image/webp" srcset="${set('webp')}" sizes="${sizes}">${tag}</picture>`;
}
// Polices hébergées avec le site (pas d'appel à Google Fonts : conformité RGPD).
// 1. polices sous licence fournies par le client : projects/<slug>/fonts/<famille>-<graisse>.woff2
//    (graisse en chiffres ou en toutes lettres : regular, medium, semibold, bold, italic…) ;
// 2. sinon, police libre récupérée depuis le registre npm (@fontsource/<famille>).
const WEIGHT_WORDS = { thin: 100, extralight: 200, light: 300, regular: 400, book: 400, normal: 400, medium: 500, semibold: 600, demibold: 600, bold: 700, extrabold: 800, black: 900 };
const fontFaces = [], fontFiles = [], fontReport = [];
fs.mkdirSync(path.join(OUT, 'assets/fonts'), { recursive: true });
for (const family of fontFamilies(variables)) {
  const fslug = slugify(family);
  const own = fs.existsSync(path.join(PROJ, 'fonts')) ? fs.readdirSync(path.join(PROJ, 'fonts')).filter(f => slugify(f).startsWith(fslug) && /\.(woff2?|otf|ttf)$/i.test(f)) : [];
  if (own.length) {
    for (const f of own) {
      const rest = slugify(f.replace(/\.[^.]+$/, '')).slice(fslug.length).replace(/^-/, '');
      const style = /italic/.test(rest) ? 'italic' : 'normal';
      const word = rest.replace(/-?italic/, '').replace(/-/g, '');
      const weight = /^\d{3}$/.test(word) ? +word : (WEIGHT_WORDS[word] || 400);
      fs.copyFileSync(path.join(PROJ, 'fonts', f), path.join(OUT, 'assets/fonts', f));
      const fmt = { woff2: 'woff2', woff: 'woff', otf: 'opentype', ttf: 'truetype' }[f.split('.').pop().toLowerCase()];
      fontFaces.push(`@font-face { font-family: "${family}"; src: url("../assets/fonts/${f}") format("${fmt}"); font-weight: ${weight}; font-style: ${style}; font-display: swap; }`);
      fontFiles.push(f);
    }
    fontReport.push(`- ${family} : ${own.length} fichier(s) fournis par le client`);
    continue;
  }
  const cache = path.join(os.tmpdir(), 'df-fonts', fslug);
  try {
    if (!fs.existsSync(path.join(cache, 'package'))) {
      fs.mkdirSync(cache, { recursive: true });
      const tgz = execSync(`npm pack @fontsource/${fslug} --silent --pack-destination "${cache}"`, { encoding: 'utf8' }).trim().split('\n').pop();
      execSync(`tar -xzf "${path.join(cache, tgz)}" -C "${cache}"`);
    }
    for (const w of [300, 400, 500, 600, 700]) for (const subset of ['latin', 'latin-ext']) {
      const f = `${fslug}-${subset}-${w}-normal.woff2`;
      const src = path.join(cache, 'package/files', f);
      if (!fs.existsSync(src)) continue;
      fs.copyFileSync(src, path.join(OUT, 'assets/fonts', f));
      const range = subset === 'latin'
        ? 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD'
        : 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF';
      fontFaces.push(`@font-face { font-family: "${family}"; src: url("../assets/fonts/${f}") format("woff2"); font-weight: ${w}; font-style: normal; font-display: swap; unicode-range: ${range}; }`);
      if (subset === 'latin') fontFiles.push(f);
    }
    fontReport.push(`- ${family} : police libre hébergée avec le site`);
  } catch (e) {
    fontReport.push(`- ⚠️ ${family} : introuvable en police libre — déposer les fichiers dans projects/${slug}/fonts/`);
  }
}
fs.writeFileSync(path.join(OUT, 'styles/fonts.css'), `/* Polices hébergées avec le site — généré par factory/build-site.mjs */\n${fontFaces.join('\n')}\n`);
const preload = fontFiles.filter(f => /-400-normal|regular/i.test(f)).slice(0, 2);
report.push('## Polices', '', ...fontReport, '');


// 2. Pages du site ------------------------------------------------------------------
// Page « 404 » (planche nommée 404, dessinée par l'équipe) → 404.html, jamais indexée.
// Multilingue : langue de chaque page (planche sans code langue = langue par défaut du projet).
// Langue par défaut à la racine, autres langues dans un sous-dossier (en/, de/…).
const DEFAULT_LANG = (project.lang || 'fr').toLowerCase();
const LANGS = [...new Set(pages.map(p => (p.lang || DEFAULT_LANG).toLowerCase()))];
const MULTI = LANGS.length > 1;
const firstOf = {};
const sitePages = pages.map(p => {
  const lang = (p.lang || DEFAULT_LANG).toLowerCase();
  const dir = lang === DEFAULT_LANG ? '' : `${lang}/`;
  if (slugify(p.page) === '404') return { ...p, lang, file: `${dir}404.html`, is404: true };
  const isFirst = !(lang in firstOf);
  if (isFirst) firstOf[lang] = true;
  return { ...p, lang, file: dir + (isFirst ? 'index.html' : `${slugify(p.page)}.html`) };
});
// Arborescence (fil d'Ariane) : numéro « 2.1 » = enfant de « 2 » dans la même langue ; l'accueil en tête.
// Un champ "parent" (nom de page) dans le fichier de page prime sur le numéro.
const homeOf = lang => sitePages.find(q => q.lang === lang && !q.is404 && /(^|\/)index\.html$/.test(q.file));
const parentOf = p => {
  if (p.parent) return sitePages.find(q => q.lang === p.lang && slugify(q.page) === slugify(p.parent)) || null;
  if (p.n == null || !String(p.n).includes('.')) return null;
  const pn = String(p.n).split('.').slice(0, -1).join('.');
  return sitePages.find(q => q.lang === p.lang && String(q.n) === pn) || null;
};
const trailOf = p => {
  const chain = []; let q = p, guard = 0;
  while (q && guard++ < 10) { chain.unshift(q); q = parentOf(q); }
  const home = homeOf(p.lang);
  if (home && chain[0] !== home) chain.unshift(home);
  if (home) home.label = HOME_LABEL[home.lang] || home.page;
  return chain;
};
const HOME_LABEL = { fr: 'Accueil', en: 'Home', de: 'Startseite', it: 'Home', es: 'Inicio' };
// Correspondances entre langues : même numéro de planche, sinon même rang dans la langue
const counterpart = (page, lang) => {
  const same = sitePages.filter(q => q.lang === lang && !q.is404);
  if (page.n != null) { const m = same.find(q => q.n === page.n); if (m) return m; }
  const idx = sitePages.filter(q => q.lang === page.lang && !q.is404).indexOf(page);
  return same[idx] || null;
};
const seoCtx = loadSeo(PROJ, OUT, project);
const STARTER = fs.existsSync(path.join(ROOT, 'VERSION')) ? fs.readFileSync(path.join(ROOT, 'VERSION'), 'utf8').trim() : '?';
report.splice(3, 0, `Starter : version ${STARTER}`, '');
const seoEntries = [];
// Mesure d'audience : Google Analytics (project.json "analytics": { "ga4": "G-XXXX" }) → bandeau de cookies
const ga = project.analytics && project.analytics.ga4 ? String(project.analytics.ga4).trim() : null;
const privacyOf = lang => (sitePages.find(p => p.lang === lang && /mentions|confidentialit|privacy|legal|donnees|cookies/i.test(slugify(p.page))) || {}).file || null;
const privacyPage = privacyOf(DEFAULT_LANG);
const formsFound = [];
let missingAlt = 0;
const pageByName = new Map(sitePages.map(p => [slugify(p.page), p.file]));
const pagesByLang = lang => new Map(sitePages.filter(p => p.lang === lang).map(p => [slugify(p.page), p.file]));

// 3. Remplissage des blocs dans Chrome ----------------------------------------------
const chromium = await getChromium();
const browser = await chromium.launch(fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome' } : {});

function wanted(block, cfg) {
  const want = {};
  for (const [figmaProp, value] of Object.entries(block.variant || {})) {
    if (figmaProp === 'breakpoint') continue;
    const rule = (cfg.attrs || {})[figmaProp];
    if (!rule) continue;
    const to = typeof rule === 'string' ? rule : rule.to;
    let v = String(value).toLowerCase();
    if (typeof rule === 'object' && rule.values && v in rule.values) v = rule.values[v];
    else if (typeof rule === 'object' && rule.values && value in rule.values) v = rule.values[value];
    if (v === null) continue;
    want[to] = v.replace(/[\/+\s]+/g, '-');
  }
  return want;
}

// Exécuté dans la page du gabarit.
function fillInPage({ comp, want, block, hide, repeat, imgMap, pageFiles }) {
  const norm = s => String(s || '').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
  const log = [];
  // Variante
  const cands = [...document.querySelectorAll(`[data-component="${comp}"]`)];
  if (!cands.length) return { error: `aucune section data-component="${comp}"` };
  let best = cands[0], bestScore = -1;
  for (const c of cands) {
    const s = Object.entries(want).reduce((n, [k, v]) => n + (c.getAttribute('data-' + k) === v ? 1 : 0), 0);
    if (s > bestScore) { best = c; bestScore = s; }
  }
  const got = Object.keys(want).map(k => `${k}=${best.getAttribute('data-' + k)}`).join(' ');
  if (bestScore < Object.keys(want).length) log.push(`variante approchée : voulu ${JSON.stringify(want)}, pris ${got}`);
  const sec = best;
  document.body.prepend(sec); // en tête de page : mise en page propre pour la mesure
  for (const el of [...document.body.children]) if (el !== sec && el.tagName !== 'SCRIPT') el.remove();

  // Éléments masqués (booléens Figma à false)
  const pick = spec => {
    const [sel, idx] = spec.split('@');
    const all = [...sec.querySelectorAll(sel)];
    return idx === undefined ? all : all.slice(+idx, +idx + 1);
  };
  for (const spec of hide) pick(spec).forEach(el => el.remove());
  // Mode structure : gabarit tel quel (contenus de remplissage), sans appariement
  // Mode de couleur de la maquette (collection Roles) → data-mode
  if (block.mode) sec.setAttribute('data-mode', block.mode);
  if (block.structureOnly) return { html: sec.outerHTML, log, changed: 0, texts: 0, placed: 0, images: 0, variant: got };

  // Slots de texte : éléments visibles portant du texte en propre
  const visible = el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden'; };
  const ownText = el => [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.nodeValue).join('');
  const slotsOf = root => [...root.querySelectorAll('*')].filter(el => !el.closest('svg') && el.tagName !== 'SCRIPT' && el.tagName !== 'STYLE' && norm(ownText(el)) && visible(el));

  // Répétitions : autant d'éléments que dans la maquette
  const figKey = t => norm(t.d ?? t.t);
  for (const sel of repeat) {
    let items = [...sec.querySelectorAll(sel)];
    if (!items.length) continue;
    // clé = textes d'origine du premier texte de chaque élément (« Entrée 01 », « Entrée 02 »…)
    const keys = new Set(items.map(it => slotsOf(it)[0]).filter(Boolean).map(el => norm(el.textContent)));
    if (!keys.size) continue;
    const n = block.texts.filter(t => keys.has(figKey(t))).length;
    if (!n || n === items.length) continue;
    while (items.length < n) { const last = items[items.length - 1]; const c = last.cloneNode(true); last.after(c); items.push(c); }
    while (items.length > n) items.pop().remove();
    log.push(`${sel} : ${n} élément(s)`);
  }

  // Appariement textes Figma ↔ slots HTML
  const sr = sec.getBoundingClientRect();
  const box = el => { const r = el.getBoundingClientRect(); return { x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height }; };
  const dist = (a, b) => Math.min(Math.abs(a.x - b.x) + Math.abs(a.y - b.y),
    Math.abs(a.x + a.w / 2 - b.x - b.w / 2) + Math.abs(a.y + a.h / 2 - b.y - b.h / 2));
  const slots = slotsOf(sec).map(el => ({ el, txt: norm(el.textContent), own: norm(ownText(el)), b: box(el) }));
  const F = block.texts.map((t, i) => ({ i, t, key: figKey(t) }));
  const pairs = [];
  for (const f of F) for (const s of slots) {
    const same = f.key && (f.key === s.txt || f.key === s.own);
    pairs.push({ f, s, same, d: dist(f.t, s.b) });
  }
  const usedF = new Set(), usedS = new Set(), match = [];
  const take = list => { for (const p of list.sort((a, b) => a.d - b.d)) if (!usedF.has(p.f.i) && !usedS.has(p.s.el)) { usedF.add(p.f.i); usedS.add(p.s.el); match.push(p); } };
  // Textes d'origine identiques (répétitions) : si autant de part et d'autre,
  // on respecte l'ordre de lecture ; sinon, au plus proche.
  const rd = (a, b) => (Math.abs(a.y - b.y) <= 6 ? a.x - b.x : a.y - b.y);
  const groups = new Map();
  for (const p of pairs.filter(p => p.same)) { if (!groups.has(p.f.key)) groups.set(p.f.key, { f: new Set(), s: new Set() }); groups.get(p.f.key).f.add(p.f); groups.get(p.f.key).s.add(p.s); }
  for (const g of groups.values()) {
    if (g.f.size !== g.s.size || g.f.size < 2) continue;
    const fs = [...g.f].sort((a, b) => rd(a.t, b.t)), ss = [...g.s].sort((a, b) => rd(a.b, b.b));
    fs.forEach((f, k) => { const s = ss[k]; if (!usedF.has(f.i) && !usedS.has(s.el)) { usedF.add(f.i); usedS.add(s.el); match.push({ f, s }); } });
  }
  take(pairs.filter(p => p.same));
  const maxD = Math.max(160, sr.width * 0.12);
  take(pairs.filter(p => !p.same && p.d < maxD));

  const setText = (el, text) => {
    // retire un préfixe porté par un enfant (ex. <a>1</a> dans une note)
    for (const c of el.children) { const ct = c.textContent.trim(); if (ct && text.startsWith(ct)) { text = text.slice(ct.length).replace(/^\s/, ''); break; } }
    const nodes = [...el.childNodes].filter(n => n.nodeType === 3 && n.nodeValue.trim());
    const lines = text.split('\n');
    const trail = /\s$/.test(nodes[nodes.length - 1]?.nodeValue || '') ? ' ' : '';
    const lead = /^\s/.test(nodes[0]?.nodeValue || '') ? ' ' : '';
    const frag = document.createDocumentFragment();
    lines.forEach((l, i) => { if (i) frag.append(document.createElement('br')); frag.append(document.createTextNode((i === 0 ? lead : '') + l + (i === lines.length - 1 ? trail : ''))); });
    nodes[0].replaceWith(frag);
    nodes.slice(1).forEach(n => n.remove());
  };
  let changed = 0;
  for (const p of match) if (norm(p.f.t.t) !== p.s.txt) { setText(p.s.el, p.f.t.t); changed++; }
  // Style de texte changé sur l'instance Figma → classe t-* correspondante (Title/XL → t-title-xl)
  const styleClass = n => 't-' + n.toLowerCase().replace(/^title\/sur-title/, 'surtitle').replace(/\s*-\s*/g, '-').replace(/[\/\s]+/g, '-');
  for (const p of match) if (p.f.t.style) {
    const cls = styleClass(p.f.t.style);
    let host = p.s.el;
    for (let e = p.s.el; e && e !== sec; e = e.parentElement) if ([...e.classList].some(c => /^t-/.test(c))) { host = e; break; }
    if (host.classList.contains(cls)) continue;
    [...host.classList].filter(c => /^t-/.test(c)).forEach(c => host.classList.remove(c));
    host.classList.add(cls);
    log.push(`style de texte ${p.f.t.style} appliqué à ${JSON.stringify(p.f.t.t.slice(0, 30))}`);
  }
  const lostF = F.filter(f => !usedF.has(f.i));
  if (lostF.length) log.push(`textes Figma non placés : ${lostF.map(f => JSON.stringify(f.t.t.slice(0, 50))).join(', ')}`);
  const lostS = slots.filter(s => !usedS.has(s.el));
  for (const s of lostS) {
    const cta = s.el.closest('.cta');
    if (cta && sec.contains(cta)) { cta.remove(); continue; } // CTA absent de la maquette
    log.push(`élément HTML sans texte Figma (laissé tel quel) : ${JSON.stringify(s.txt.slice(0, 50))}`);
  }

  // Images
  const imgs = [...sec.querySelectorAll('img')].filter(im => !/\/icons\/|logo/.test(im.getAttribute('src') || '') && visible(im)).map(el => ({ el, b: box(el) }));
  const used = new Set(); let placed = 0;
  for (const fi of block.images) {
    let bestI = null, bd = Infinity;
    for (const im of imgs) if (!used.has(im.el)) { const d = dist(fi, im.b); if (d < bd) { bd = d; bestI = im; } }
    if (!bestI) { log.push(`image Figma sans emplacement (${fi.hash.slice(0, 8)})`); continue; }
    used.add(bestI.el);
    const file = imgMap[fi.hash];
    if (file) { bestI.el.setAttribute('src', '../assets/img/' + file); bestI.el.removeAttribute('srcset'); bestI.el.setAttribute('data-vw', String(Math.max(5, Math.min(100, Math.round(bestI.b.w / window.innerWidth * 100))))); placed++; }
    else log.push(`image non téléchargée : ${fi.hash}`);
  }
  // Liens Figma (prototype « Navigate to » ou lien sur un texte) → <a> le plus proche
  const anchors = [...sec.querySelectorAll('a')].filter(visible).map(el => ({ el, b: box(el) }));
  const slugN = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const usedA = new Set(); let linked = 0;
  for (const l of (block.links || [])) {
    let best = null, bd = Infinity;
    for (const a of anchors) if (!usedA.has(a.el)) { const d = dist(l, a.b); if (d < bd) { bd = d; best = a; } }
    if (!best || bd > 200) { log.push(`lien Figma sans bouton correspondant : ${l.to}`); continue; }
    usedA.add(best.el);
    if (l.to.startsWith('url:')) {
      const u = l.to.slice(4); best.el.setAttribute('href', u);
      if (/^https?:/.test(u)) { best.el.setAttribute('target', '_blank'); best.el.setAttribute('rel', 'noopener'); }
    } else {
      const f = pageFiles[slugN(l.to.slice(5))];
      if (f) best.el.setAttribute('href', '../' + f); else log.push(`lien vers une planche inconnue : ${l.to.slice(5)}`);
    }
    linked++;
  }
  if (linked) log.push(`${linked} lien(s) posé(s) depuis Figma`);
  return { html: sec.outerHTML, log, changed, texts: F.length, placed, images: block.images.length, variant: got };
}

const templateCache = new Map();
function templateInfo(file) {
  if (templateCache.has(file)) return templateCache.get(file);
  const html = fs.readFileSync(path.join(ROOT, 'blocks', file), 'utf8');
  const css = [...html.matchAll(/<link rel="stylesheet" href="\.\.\/(styles\/[^"]+)"/g)].map(m => m[1]).filter(h => !h.includes('/dev/'));
  const js = [...html.matchAll(/<script src="\.\.\/(scripts\/[^"]+)"/g)].map(m => m[1]).filter(h => !h.includes('grid-overlay'));
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1].trim());
  const comp = (html.match(/data-component="([^"]+)"/) || [])[1];
  const info = { css, js, inline, comp };
  templateCache.set(file, info);
  return info;
}
// Images de moins de 200 px de large (pictos de remplissage du maître) : ignorées, le gabarit garde son visuel.
const imgMap = Object.fromEntries(images.map(f => [f.replace(/\.[^.]+$/, ''), f])
  .filter(([h]) => !variants[h] || Math.max(...variants[h].widths) >= 200));

for (const page of sitePages) {
  const W = page.frame.w || 1920;
  const ctx = await browser.newContext({ viewport: { width: W, height: 1200 } });
  const tab = await ctx.newPage();
  const parts = [], css = new Set(['styles/tokens.css', 'styles/base.css', 'styles/a11y.css', 'styles/atoms/cta.css', 'styles/atoms/link.css', 'styles/atoms/field.css']), js = new Set(), inline = new Set();
  report.push(`## ${page.page} → ${page.file}`, '');
  for (const block of page.blocks) {
    if (block.skipped) { report.push(`- ⚠️ calque « ${block.name} » (${block.type}) ignoré : pas une instance de composant`); continue; }
    const key = slugify(block.set);
    const cfg = blocksCfg[key];
    if (!cfg) { report.push(`- ⚠️ « ${block.set} » : aucun bloc correspondant dans factory/blocks.json`); continue; }
    const info = templateInfo(cfg.file);
    const hide = Object.entries(cfg.hide || {}).filter(([k]) => block.booleans && block.booleans[k] === false).map(([, v]) => v);
    await tab.goto(pathToFileURL(path.join(ROOT, 'blocks', cfg.file)).href);
    await tab.evaluate(() => document.fonts.ready);
    const res = await tab.evaluate(fillInPage, { comp: info.comp, want: wanted(block, cfg), block, hide, repeat: cfg.repeat || [], imgMap, pageFiles: Object.fromEntries(pagesByLang(page.lang)) });
    if (res.error) { report.push(`- ❌ ${block.set} : ${res.error}`); continue; }
    info.css.forEach(c => css.add(c)); info.js.forEach(j => js.add(j)); info.inline.forEach(s => inline.add(s));
    parts.push({ key, html: res.html });
    report.push(block.structureOnly ? `- ${block.set} (${res.variant || 'unique'})` : `- ${block.set} (${res.variant || 'unique'}) : ${res.changed}/${res.texts} textes modifiés, ${res.placed}/${res.images} images`);
    res.log.forEach(l => report.push(`  - ${l}`));
  }
  await ctx.close();

  // Liens : logo → accueil ; entrées de navigation et breadcrumbs → pages du même nom
  // Fond de page : mode commun à tous les blocs de la maquette (évite un liseré clair entre deux blocs sombres)
  const modes = [...new Set(page.blocks.filter(b => !b.skipped).map(b => b.mode || 'neutral'))];
  const bodyMode = modes.length === 1 && modes[0] !== 'neutral' ? modes[0] : null;
  let body = parts.map(p => p.html).join('\n<!--df-block-->\n')
  if (logoSvg) body = body.replace(/<img[^>]*src="(?:\.\.\/)?assets\/logo\.svg"[^>]*>/g, logoSvg);
  body = body
    .replace(/(src|href)="\.\.\//g, '$1="')
    .replace(/<a ([^>]*?)href="#"([^>]*)>([\s\S]*?)<\/a>/g, (m, a, b, inner) => {
      if (/data-element="logo"/.test(a + b)) return `<a ${a}href="${page.lang === DEFAULT_LANG ? '' : page.lang + '/'}index.html"${b}>${inner}</a>`;
      const label = slugify(inner.replace(/<[^>]+>/g, ''));
      const target = pagesByLang(page.lang).get(label) || (label === 'accueil' || label === 'home' ? (page.lang === DEFAULT_LANG ? 'index.html' : `${page.lang}/index.html`) : null);
      return target ? `<a ${a}href="${target}"${b}>${inner}</a>` : m;
    });
  // Fil d'Ariane dynamique (bloc « fil d'arianne » et fil du pied de page) : reconstruit d'après
  // l'arborescence du site, quels que soient les textes de la maquette.
  page.trail = trailOf(page);
  {
    const label = q => (q === homeOf(page.lang) ? (HOME_LABEL[page.lang] || q.page) : q.page);
    const items = page.trail.map((q, i) => i === page.trail.length - 1
      ? `<li><span aria-current="page">${label(q)}</span></li>`
      : `<li><a href="${q.file}">${label(q)}</a></li>`).join('');
    let n = 0;
    body = body.replace(/(<nav\b[^>]*(?:data-component="breadcrumb"|data-element="breadcrumb")[^>]*>\s*<ol\b[^>]*>)[\s\S]*?(<\/ol>)/g, (m, a, c) => { n++; return a + items + c; });
    if (n) report.push(`- Fil d'Ariane (${n}) : ${page.trail.map(label).join(' › ')}`);
  }
  // Liens : boutons et liens restés sans destination (suggestion si le libellé évoque une page) ;
  // pied de page détaillé lien par lien.
  {
    const chunks = body.split('\n<!--df-block-->\n');
    const pagesL = [...pagesByLang(page.lang)].filter(([s]) => s && s !== '404');
    const suggest = label => { const sl = slugify(label); if (sl.length < 3) return null; const m = pagesL.find(([s]) => sl === s || sl.includes(s) || (s.includes(sl) && sl.length > 4)); return m ? m[1] : null; };
    const missing = [], footerRows = [];
    chunks.forEach((c, i) => {
      const key = parts[i] ? parts[i].key : '?';
      for (const m of c.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)) {
        if (/data-element="logo"/.test(m[1])) continue;
        const href = (m[1].match(/href="([^"]*)"/) || [])[1];
        const label = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() || (m[1].match(/aria-label="([^"]*)"/) || [])[1] || '(sans libellé)';
        const empty = !href || href === '#';
        const sug = empty ? suggest(label) : null;
        if (key === 'footer') footerRows.push(`${empty ? '⚠️' : '✅'} « ${label} » → ${empty ? 'aucun lien' + (sug ? ` (suggestion : ${sug})` : '') : href}`);
        else if (empty) missing.push(`« ${label} » (${key})${sug ? ` → suggestion : ${sug}` : ''}`);
      }
    });
    // doublons (menu desktop + menu mobile, colonnes répétées) regroupés : « libellé » ×n
    const group = list => { const m = new Map(); for (const x of list) m.set(x, (m.get(x) || 0) + 1); return [...m].map(([x, n]) => n > 1 ? `${x} ×${n}` : x); };
    missing.splice(0, missing.length, ...group(missing));
    footerRows.splice(0, footerRows.length, ...group(footerRows));
    page._unlinked = missing.length + footerRows.filter(r => r.startsWith('⚠️')).length;
    report.push(missing.length ? `- ⚠️ Boutons et liens sans destination (${missing.length}) : ${missing.join(' ; ')}` : '- ✅ Tous les boutons du contenu ont une destination');
    if (footerRows.length) report.push(`- Pied de page (${footerRows.filter(r => r.startsWith('⚠️')).length} sans lien) :`, ...footerRows.map(r => '  - ' + r));
  }
  // Accessibilité : <main> autour des blocs de contenu, lien d'évitement, hiérarchie de titres
  {
    const hIdx = parts.findIndex(p => p.key === 'header'), fIdx = parts.map(p => p.key).lastIndexOf('footer');
    const chunks = body.split('\n<!--df-block-->\n');
    if (chunks.length === parts.length) {
      const startM = hIdx === 0 ? 1 : 0, endM = fIdx === parts.length - 1 ? parts.length - 1 : parts.length;
      chunks[startM] = '<main id="contenu" tabindex="-1">\n' + chunks[startM];
      chunks[endM - 1] = chunks[endM - 1] + '\n</main>';
      body = chunks.join('\n\n');
    } else body = chunks.join('\n\n');
    body = `<a class="skip-link" href="#contenu">${page.lang === 'fr' ? 'Aller au contenu' : 'Skip to content'}</a>\n` + body;
    const mainHtml = body.slice(body.indexOf('<main'), body.indexOf('</main>'));
    const h1s = (mainHtml.match(/<h1\b/g) || []).length;
    if (h1s === 0) {
      const m = mainHtml.match(/<h([2-6])\b([^>]*)>([\s\S]*?)<\/h\1>/);
      if (m) { body = body.replace(m[0], `<h1${m[2]}>${m[3]}</h1>`); report.push(`- Accessibilité : premier titre de la page passé en h1`); }
    } else if (h1s > 1) {
      let seen = 0;
      body = body.replace(/<h1\b([^>]*)>([\s\S]*?)<\/h1>/g, (all, attrs, inner) => (seen++ === 0 ? all : `<h2${attrs}>${inner}</h2>`));
      report.push(`- Accessibilité : ${h1s - 1} h1 en trop passé(s) en h2`);
    }
  }
  let first = true;
  body = body.replace(/<img\b[^>]*>/g, t => { const out = pictureFor(t, first); if (out !== t) first = false; return out; });
  if (ga) { css.add('styles/consent.css'); js.add('scripts/consent.js'); }
  // Formulaires : envoi vers le service de project.json ("forms": { "endpoint": "https://…" })
  const endpoint = project.forms && project.forms.endpoint;
  if (endpoint) {
    body = body.replace(/<form\b([^>]*)\saction="#"([^>]*)>/g, (m, a, c) => `<form${a} action="${endpoint}"${c.replace(/\sdata-demo/, '')} data-endpoint>`)
      .replace(/(<form\b[^>]*data-endpoint>)/g, '$1<input type="text" name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">');
  }
  const pageForms = parts.filter(p => p.key === 'form' || p.key === 'newsletter').map(p => p.key);
  if (pageForms.length) formsFound.push(`${page.page} (${[...new Set(pageForms)].join(', ')})`);
  // Multilingue : sélecteur de langue (pied de page, liste des liens légaux) et balises hreflang
  let hreflang = '';
  if (MULTI && !page.is404) {
    const alts = LANGS.map(l => [l, counterpart(page, l)]).filter(([, q]) => q);
    const abs = f => (seoCtx.base ? seoCtx.base + f.replace(/(^|\/)index\.html$/, '$1') : f);
    hreflang = alts.map(([l, q]) => `  <link rel="alternate" hreflang="${l}" href="${abs(q.file)}">`).join('\n')
      + `\n  <link rel="alternate" hreflang="x-default" href="${abs((counterpart(page, DEFAULT_LANG) || page).file)}">`;
    const sw = `<li class="lang-switch">${alts.map(([l, q]) => l === page.lang
      ? `<span aria-current="true" lang="${l}">${l.toUpperCase()}</span>`
      : `<a href="${q.file}" hreflang="${l}" lang="${l}">${l.toUpperCase()}</a>`).join(' / ')}</li>`;
    const legal = body.match(/(<nav[^>]*data-element="legal"[^>]*>[\s\S]*?)(<\/ul>)/);
    body = legal ? body.replace(legal[0], legal[1] + sw + legal[2]) : body.replace(/<\/footer>/, `<ul class="lang-switch-list">${sw}</ul></footer>`);
  }
  const meta = pageMeta(seoCtx, project, page, parts);
  const firstImage = (body.match(/<img[^>]*src="(assets\/img\/[^"]+)"/) || [])[1] || null;
  seoEntries.push({ page, meta });
  report.push(`- SEO : « ${meta.title} »${meta.generated ? ' (title/description par défaut : compléter seo.json)' : ''}`);
  const html = `<!doctype html>
<html lang="${page.lang}"${ga ? ` data-ga="${ga}"${privacyOf(page.lang) ? ` data-privacy="${privacyOf(page.lang)}"` : ''}` : ''}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="generator" content="Bonhomme Digital Factory ${STARTER}">
${headTags(seoCtx, project, page, meta, firstImage)}
${preload.map(f => `  <link rel="preload" href="assets/fonts/${f}" as="font" type="font/woff2" crossorigin>`).join('\n')}
  <link rel="stylesheet" href="styles/fonts.css">
${[...css].map(c => `  <link rel="stylesheet" href="${c}">`).join('\n')}${hasOverrides ? '\n  <link rel="stylesheet" href="styles/project.css">' : ''}
${hreflang}
  ${jsonLd(seoCtx, project, page, sitePages.filter(q => q.lang === page.lang), body, meta)}
</head>
<body${bodyMode ? ` data-mode="${bodyMode}"` : ''}>
${body}
${[...js].map(j => `  <script src="${j}"></script>`).join('\n')}
${[...inline].map(s => `  <script>${s}</script>`).join('\n')}
</body>
</html>
`;
  const depth = page.file.split('/').length - 1;
  const out = depth ? html.replace(/(\s(?:href|src|srcset|content)=")([^"]*)"/g, (m, a, v) => {
    if (/^\s*$/.test(v) || /^(https?:|mailto:|tel:|#|data:|\/|\.\.\/)/.test(v) || (a.includes('content') && !/^(assets|styles|scripts)\//.test(v))) return m;
    return a + v.split(/,\s*/).map(part => '../'.repeat(depth) + part).join(', ') + '"';
  }) : html;
  fs.mkdirSync(path.dirname(path.join(OUT, page.file)), { recursive: true });
  fs.writeFileSync(path.join(OUT, page.file), out);
  report.push('');
}
// Audit d'accessibilité automatique (axe-core) sur chaque page générée
try {
  const axePath = path.join(ROOT, 'node_modules/axe-core/axe.min.js');
  if (fs.existsSync(axePath)) {
    report.push('## Accessibilité (audit axe-core, normes WCAG A/AA)', '');
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const tab = await ctx.newPage();
    for (const page of sitePages) {
      await tab.goto(pathToFileURL(path.join(OUT, page.file)).href);
      await tab.addScriptTag({ path: axePath });
      const res = await tab.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] } })).violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, n: v.nodes.length })));
      report.push(`- ${page.file} : ${res.length ? res.map(v => `⚠️ ${v.help} (${v.id}, ${v.impact}, ${v.n}×)`).join(' ; ') : '✅ aucune erreur détectée'}`);
    }
    await ctx.close();
    const cs = contrast(variables).filter(c => !c.ok);
    report.push('', `- Contrastes des couleurs (tableau de variables) : ${cs.length ? cs.map(c => `⚠️ [${c.mode}] ${c.label} ${c.ratio}:1 < ${c.min}`).join(' ; ') : '✅ conformes'}`, '');
  }
} catch (e) { report.push(`- audit d'accessibilité impossible : ${e.message}`); }
await browser.close();
siteFiles(seoCtx, project, OUT, seoEntries);
const unlinked = sitePages.reduce((n, p) => n + (p._unlinked || 0), 0);
report.push('## Avant publication — questions à poser', '',
  unlinked ? `- ❓ ${unlinked} bouton(s) ou lien(s) sans destination (détail par page ci-dessus, pied de page compris) : les poser dans Figma (prototype « Navigate to » / « Open link » sur les planches Desktop 1920) ou valider les suggestions.` : '- Tous les liens ont une destination.',
  formsFound.length
    ? `- ❓ Formulaire(s) : ${formsFound.join(' ; ')}. La mention RGPD sous chaque formulaire est-elle rédigée (finalité, destinataire, durée de conservation, droits, lien vers la politique) et le traitement est-il décrit dans les mentions légales ?`
    : '- Aucun formulaire.',
  formsFound.length && !(project.forms && project.forms.endpoint) ? '- ⚠️ Les formulaires n\'envoient rien : renseigner "forms": { "endpoint": "…" } dans project.json (service d\'envoi, ex. Formspree, ou script du client).' : '',
  ga ? `- Google Analytics ${ga} : bandeau de cookies actif${privacyPage ? `, lien « En savoir plus » vers ${privacyPage}` : ' — ⚠️ aucune page de mentions/confidentialité trouvée pour le lien « En savoir plus »'}.`
     : '- ❓ Le site doit-il utiliser Google Analytics ? Si oui : identifiant G-XXXX dans project.json ("analytics": { "ga4": "…" }) → bandeau de cookies ajouté automatiquement.',
  '');
report.push('## Référencement', '',
  `- robots.txt : ${seoCtx.indexable ? 'indexation ouverte' : 'préproduction, indexation interdite'}`,
  `- sitemap.xml : ${seoCtx.base ? 'généré' : 'non généré (renseigner "url" dans project.json)'}`,
  '- llms.txt : généré',
  `- favicon : ${seoCtx.favicon || '⚠️ absent (projects/' + slug + '/favicon.svg)'}`,
  `- 404 : ${sitePages.some(p => p.is404) ? 'planche 404 intégrée' : '⚠️ pas de planche « 404 » dans la page DA'}`,
  `- textes alternatifs manquants : ${missingAlt}${missingAlt ? ' (compléter images dans seo.json)' : ''}`, '');
fs.writeFileSync(path.join(PROJ, 'rapport.md'), report.join('\n') + '\n');
console.log(report.join('\n'));
console.log(`\nSite écrit dans sites/${slug}/ (${sitePages.length} page(s)).`);
