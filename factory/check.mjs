#!/usr/bin/env node
// Digital Factory — contrôle du fichier Figma avant génération.
//
//   node factory/check.mjs <slug>
//
// Lit projects/<slug>/pages/*.json (retour de extract-structure.js ou de extract-page.js)
// et liste ce qu'il faut corriger dans Figma avant de générer. Ne lit rien de plus dans
// Figma : le contrôle ne coûte rien. Code de sortie 1 s'il reste un point bloquant.
//
// Bloquant (❌) : calque qui n'est pas une instance (détaché, groupe, image posée à la main),
//   composant inconnu du starter, page sans planche.
// À vérifier (⚠️) : variante absente du starter (une variante proche sera prise), header
//   absent ou pas en premier, footer absent ou pas en dernier, page sans planche mobile,
//   deux pages au même nom.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const slugify = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const slug = process.argv[2];
if (!slug) { console.error('usage : node factory/check.mjs <slug>'); process.exit(1); }
const PROJ = path.join(ROOT, 'projects', slug);
const cfgAll = JSON.parse(fs.readFileSync(path.join(HERE, 'blocks.json'), 'utf8'));

// Variantes disponibles dans chaque gabarit HTML
const templateVariants = new Map();
function variantsOf(file) {
  if (templateVariants.has(file)) return templateVariants.get(file);
  const html = fs.readFileSync(path.join(ROOT, 'blocks', file), 'utf8');
  const list = [...html.matchAll(/<[a-z]+\s[^>]*data-component="[^"]+"[^>]*>/g)].map(m => {
    const o = {}; for (const a of m[0].matchAll(/data-([a-z-]+)="([^"]*)"/g)) if (a[1] !== 'component') o[a[1]] = a[2];
    return o;
  });
  templateVariants.set(file, list);
  return list;
}
function wanted(variant, cfg) {
  const want = {};
  for (const [prop, value] of Object.entries(variant || {})) {
    if (prop === 'breakpoint') continue;
    const rule = (cfg.attrs || {})[prop];
    if (!rule) continue;
    const to = typeof rule === 'string' ? rule : rule.to;
    let v = String(value).toLowerCase();
    if (typeof rule === 'object' && rule.values) { if (v in rule.values) v = rule.values[v]; else if (value in rule.values) v = rule.values[value]; }
    if (v === null) continue;
    want[to] = v.replace(/[\/+\s]+/g, '-');
  }
  return want;
}
const parseVariant = s => { const o = {}; for (const p of String(s).split(',')) { const i = p.indexOf('='); if (i > 0) o[p.slice(0, i).trim()] = p.slice(i + 1).trim(); } return o; };

const files = fs.readdirSync(path.join(PROJ, 'pages')).filter(f => f.endsWith('.json')).sort();
const out = [`# Contrôle du fichier Figma — ${slug}`, ''];
let blocking = 0, warnings = 0;
const names = new Map();
for (const f of files) {
  const p = JSON.parse(fs.readFileSync(path.join(PROJ, 'pages', f), 'utf8'));
  const issues = [];
  const add = (lvl, msg) => { issues.push(`- ${lvl} ${msg}`); lvl === '❌' ? blocking++ : warnings++; };
  const blocks = (p.blocks || []).map(b => Array.isArray(b)
    ? (b[1].startsWith('!') ? { id: b[0], skipped: true, name: b[1].slice(1), type: b[2] } : { id: b[0], set: b[1], variant: parseVariant(b[2]) })
    : b);
  const key = slugify(p.page) + '|' + (p.lang || '');
  if (names.has(key)) add('⚠️', `même nom que la page « ${names.get(key)} » : renommer l'une des deux planches`);
  names.set(key, p.page);
  if (!blocks.length) add('❌', 'planche vide ou introuvable');
  if (p.frames && p.frames.length < 2) add('⚠️', 'pas de planche mobile (375) : la recette mobile se fera sans référence');
  blocks.forEach((b, i) => {
    const where = `bloc ${i + 1}`;
    if (b.skipped) { add('❌', `${where} « ${b.name} » (${b.type}) n'est pas une instance de composant : rattacher au composant de la Library (id ${b.id})`); return; }
    const cfg = cfgAll[slugify(b.set)];
    if (!cfg) { add('❌', `${where} « ${b.set} » : composant inconnu du starter (à intégrer comme nouveau bloc, ou à remplacer)`); return; }
    const want = wanted(b.variant, cfg);
    const vs = variantsOf(cfg.file);
    if (Object.keys(want).length && !vs.some(v => Object.entries(want).every(([k, val]) => v[k] === val)))
      add('⚠️', `${where} « ${b.set} » : variante ${Object.entries(want).map(([k, v]) => `${k}=${v}`).join(', ')} absente du starter, une variante proche sera utilisée`);
  });
  const sets = blocks.map(b => slugify(b.set || ''));
  if (!sets.includes('header')) add('⚠️', 'pas de header');
  else if (sets[0] !== 'header') add('⚠️', 'le header n\'est pas le premier bloc');
  if (!sets.includes('footer')) add('⚠️', 'pas de footer');
  else if (sets[sets.length - 1] !== 'footer') add('⚠️', 'le footer n\'est pas le dernier bloc');
  out.push(`## ${p.page} (${blocks.length} blocs)`, '', ...(issues.length ? issues : ['- ✅ rien à signaler']), '');
}
out.push(blocking ? `**${blocking} point(s) bloquant(s)**, ${warnings} à vérifier.` : `Aucun point bloquant, ${warnings} à vérifier.`);
fs.writeFileSync(path.join(PROJ, 'controle.md'), out.join('\n') + '\n');
console.log(out.join('\n'));
process.exit(blocking ? 1 : 0);
