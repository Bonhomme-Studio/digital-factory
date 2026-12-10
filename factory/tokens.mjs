#!/usr/bin/env node
// Digital Factory — variables Figma → tokens CSS.
//
//   node factory/tokens.mjs diff  <variables.json> [maître.json]   → rapport des écarts au maître
//   node factory/tokens.mjs build <variables.json> <sortie.css>     → génère tokens.css
//
// <variables.json> = retour de factory/figma/extract-variables.js.
// Le maître de référence est factory/master/variables.json (à rafraîchir quand le
// fichier Figma maître évolue : relancer extract-variables.js sur le maître).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const slug = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const FIX = { sucess: 'success', secondry: 'secondary' };
const fix = s => s.split('-').map(w => FIX[w] || w).join('-');
const WEIGHTS = { thin: 100, extralight: 200, light: 300, regular: 400, normal: 400, medium: 500, semibold: 600, bold: 700, extrabold: 800, black: 900 };
const BREAKPOINTS = ['375', '1024', '1440', '1920']; // ordre mobile-first

const load = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const coll = (data, re) => data.find(c => re.test(c.name));

// Nom Figma → variable CSS -----------------------------------------------------
function cssName(figmaName) {
  const parts = figmaName.split('/').map(p => p.trim());
  const [root] = parts;
  if (/^brand$/i.test(root)) {                       // Brand/AA/Black, Brand/Primary/Primary 900
    const group = fix(slug(parts[1]));
    const words = fix(slug(parts[parts.length - 1])).split('-');
    const last = words[words.length - 1];
    const name = /^\d+$/.test(last) ? last : words.join('-');
    return `--color-${group}-${name}`;
  }
  if (/^font$/i.test(root)) {
    const kind = slug(parts[1]);
    if (kind.startsWith('famil')) return `--font-family-${slug(parts[2])}`;
    if (kind === 'weight') return `--font-weight-${slug(parts[2])}`;
    if (kind === 'size') return `--font-size-${slug(parts[2])}`;
  }
  if (/^spacing$/i.test(root)) {
    const kind = slug(parts[1]);
    if (kind === 'container-size') return `--container-${slug(parts[2])}`;
    if (kind === 'elements') return `--space-${slug(parts[2])}`;
    if (kind === 'grid') return `--grid-${slug(parts[2])}`;
  }
  return `--${fix(slug(parts[parts.length - 1]))}`; // rôles : Base/surface → --surface
}

function cssValue(v, name) {
  if (typeof v === 'string' && v.startsWith('→')) return `var(${cssName(v.slice(1))})`;
  if (typeof v === 'string' && /^#[0-9a-f]{6}\/[\d.]+$/i.test(v)) {
    const [h, a] = v.split('/');
    const n = parseInt(h.slice(1), 16);
    return `rgb(${n >> 16} ${(n >> 8) & 255} ${n & 255} / ${a})`;
  }
  if (typeof v === 'number') return name.startsWith('--font-weight') ? String(v) : `${v}px`;
  if (name.startsWith('--font-family')) return `"${v}", system-ui, sans-serif`;
  if (name.startsWith('--font-weight')) return String(WEIGHTS[slug(v).replace(/-/g, '')] || v);
  return String(v);
}

// Diff -------------------------------------------------------------------------
function flatten(data) {
  const m = new Map();
  for (const c of data) for (const [n, t, vals] of c.vars) m.set(`${c.name} › ${n}`, { t, vals });
  return m;
}
function diff(clientFile, masterFile = path.join(HERE, 'master/variables.json')) {
  const a = flatten(load(masterFile)), b = flatten(load(clientFile));
  const changed = [], added = [], removed = [];
  for (const [k, v] of b) {
    if (!a.has(k)) { added.push(k); continue; }
    const o = a.get(k).vals;
    for (const mode of Object.keys(v.vals)) {
      if (JSON.stringify(o[mode]) !== JSON.stringify(v.vals[mode])) changed.push(`${k} [${mode}] : ${o[mode]} → ${v.vals[mode]}`);
    }
  }
  for (const k of a.keys()) if (!b.has(k)) removed.push(k);
  return { changed, added, removed };
}

// Build ------------------------------------------------------------------------
function build(data) {
  const out = [];
  const L = s => out.push(s);
  L('/* ==========================================================================');
  L('   Bonhomify — design tokens');
  L('   Généré par factory/tokens.mjs depuis les variables du fichier Figma.');
  L('   Ne pas éditer à la main : ce fichier est régénéré à chaque projet.');
  L('   ========================================================================== */');

  // Couleurs (primitives)
  const colors = coll(data, /colou?r/i);
  if (colors) {
    L('\n/* 02 · Colors — primitives */\n:root {');
    const mode = colors.modes[0];
    for (const [n, , vals] of colors.vars) { const c = cssName(n); L(`  ${c}: ${cssValue(vals[mode], c)};`); }
    L('}');
  }

  // Rôles (modes de couleur)
  const roles = coll(data, /role/i);
  if (roles) {
    L('\n/* 04 · Roles — modes (le premier est le mode par défaut)\n   Usage : <section data-mode="dark">…</section> */');
    roles.modes.forEach((mode, i) => {
      const sel = `[data-mode="${slug(mode)}"]`;
      L(`${i === 0 ? `:root,\n${sel}` : sel} {`);
      for (const [n, , vals] of roles.vars) { const c = cssName(n); L(`  ${c}: ${cssValue(vals[mode], c)};`); }
      L('}');
    });
  }

  // Collections responsives : typo et espacements
  const responsive = (c, title, skip = () => false) => {
    if (!c) return;
    const modes = BREAKPOINTS.filter(b => c.modes.includes(b));
    const extra = c.modes.filter(m => !BREAKPOINTS.includes(m));
    L(`\n/* ${title} — breakpoints Figma : ${c.modes.join(', ')} */`);
    let prev = {};
    modes.forEach((bp, i) => {
      const lines = [];
      for (const [n, , vals] of c.vars) {
        const name = cssName(n);
        if (skip(name)) continue;
        const v = cssValue(vals[bp], name);
        if (prev[name] !== v) lines.push(`  ${name}: ${v};`);
        prev[name] = v;
      }
      if (!lines.length) return;
      if (i === 0) L(`:root {\n${lines.join('\n')}\n}`);
      else L(`@media (min-width: ${bp}px) {\n  :root {\n${lines.map(l => '  ' + l).join('\n')}\n  }\n}`);
    });
    if (extra.length) L(`/* Modes non reconnus ignorés : ${extra.join(', ')} */`);
  };
  responsive(coll(data, /typo/i), '01 · Typography');

  // Grille : fluide, indépendante des valeurs Figma (proportionnelle à la largeur)
  L(`
/* 03 · Spacing — grille fluide : 12 colonnes en mobile, 24 dès 1024 */
:root {
  --grid-columns: 12;
  --col: calc(100vw / var(--grid-columns));
  --grid-quarter-col: calc(var(--col) / 4);
  --grid-demi-col: calc(var(--col) / 2);
${Array.from({ length: 12 }, (_, i) => `  --grid-${i + 1}-col: ${i ? `calc(var(--col) * ${i + 1})` : 'var(--col)'};`).join('\n')}
}
@media (min-width: 1024px) {
  :root { --grid-columns: 24; }
}`);
  responsive(coll(data, /spacing/i), '03 · Spacing — conteneurs et respirations', n => n.startsWith('--grid-'));

  // Variables d'autres collections (ajoutées par le projet)
  const known = /typo|colou?r|role|spacing/i;
  for (const c of data.filter(c => !known.test(c.name))) {
    L(`\n/* Collection projet : ${c.name} (mode ${c.modes[0]}) */\n:root {`);
    for (const [n, , vals] of c.vars) { const name = cssName(n); L(`  ${name}: ${cssValue(vals[c.modes[0]], name)};`); }
    L('}');
  }
  return out.join('\n') + '\n';
}

// Polices → URL Google Fonts ----------------------------------------------------
export function fontFamilies(data) {
  const t = coll(data, /typo/i);
  const fams = new Set();
  if (t) for (const [n, , vals] of t.vars) if (/famil/i.test(n)) fams.add(Object.values(vals)[0]);
  return [...fams];
}
export function googleFontsHref(families) {
  const q = families.map(f => `family=${encodeURIComponent(f).replace(/%20/g, '+')}:wght@400;500;600;700`).join('&');
  return `https://fonts.googleapis.com/css2?${q}&display=swap`;
}
// Contrastes WCAG des rôles de couleur, mode par mode ---------------------------
function resolveColor(data, name, mode) {
  for (let i = 0; i < 10; i++) {
    let found = null;
    for (const c of data) for (const [n, t, vals] of c.vars) if (n === name && t === 'C') found = { c, vals };
    if (!found) return null;
    const v = found.vals[mode] ?? Object.values(found.vals)[0];
    if (typeof v === 'string' && v.startsWith('→')) { name = v.slice(1); mode = null; continue; }
    return v;
  }
  return null;
}
const lum = hex => {
  const n = parseInt(hex.slice(1, 7), 16);
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
function contrast(data) {
  const roles = coll(data, /role/i);
  if (!roles) return [];
  const find = re => (roles.vars.find(([n]) => re.test(n)) || [])[0];
  const pairs = [
    ['texte principal / fond', find(/contrast-high/i), find(/surface$/i), 4.5],
    ['texte secondaire / fond', find(/contrast-medium/i), find(/surface$/i), 4.5],
    ['accent / fond', find(/accent$/i), find(/surface$/i), 3],
    ['bouton : texte / fond', find(/cta-foreground$/i), find(/cta-surface$/i), 4.5],
    ['bouton secondaire / fond', find(/cta-outline-foreground$/i), find(/surface$/i), 4.5],
  ].filter(p => p[1] && p[2]);
  const out = [];
  for (const mode of roles.modes) for (const [label, fg, bg, min] of pairs) {
    const a = resolveColor(data, fg, mode), b = resolveColor(data, bg, mode);
    if (!a || !b || !/^#[0-9a-f]{6}/i.test(a) || !/^#[0-9a-f]{6}/i.test(b)) continue;
    const r = ratio(a, b);
    out.push({ mode, label, fg: a, bg: b, ratio: Math.round(r * 100) / 100, min, ok: r >= min });
  }
  return out;
}
export { build, diff, load, contrast };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd, a, b] = process.argv.slice(2);
  if (cmd === 'diff') {
    const r = diff(a, b);
    console.log(`Variables modifiées : ${r.changed.length}`); r.changed.forEach(l => console.log('  ~ ' + l));
    console.log(`Variables ajoutées : ${r.added.length}`); r.added.forEach(l => console.log('  + ' + l));
    console.log(`Variables supprimées : ${r.removed.length}`); r.removed.forEach(l => console.log('  - ' + l));
  } else if (cmd === 'contrast') {
    for (const c of contrast(load(a))) console.log(`${c.ok ? '✅' : '⚠️'} [${c.mode}] ${c.label} : ${c.ratio}:1 (min ${c.min}) ${c.fg} / ${c.bg}`);
  } else if (cmd === 'build') {
    fs.writeFileSync(b, build(load(a)));
    console.log(`tokens écrits : ${b}`);
  } else {
    console.log('usage : node factory/tokens.mjs diff <variables.json> [maître.json] | build <variables.json> <sortie.css>');
    process.exit(1);
  }
}
