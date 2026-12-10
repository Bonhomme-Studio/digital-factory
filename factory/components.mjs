#!/usr/bin/env node
// Digital Factory — comparaison des composants retouchés dans la Library du fichier dupliqué.
//
//   node factory/components.mjs keys <slug>                      → clés « set|variante » utilisées (KEYS du script Figma)
//   node factory/components.mjs diff <maître.json> <client.json>  → composants dont l'empreinte diffère
//   node factory/components.mjs detail <maître.json> <client.json> → propriétés qui diffèrent, composant par composant
//
// Les fichiers JSON sont les retours de factory/figma/fingerprint-components.js (MODE 'fp' ou 'detail'),
// exécuté avec les mêmes KEYS sur le maître et sur le fichier dupliqué. Les écarts se traduisent en
// surcharges CSS dans projects/<slug>/overrides.css (publié en dernier, après les styles des blocs).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const [cmd, a, b] = process.argv.slice(2);

if (cmd === 'keys') {
  const dir = path.join(ROOT, 'projects', a, 'pages');
  const keys = [];
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
    for (const blk of load(path.join(dir, f)).blocks || []) {
      let k = null;
      if (Array.isArray(blk)) { if (!blk[1].startsWith('!')) k = blk[2] ? `${blk[1]}|${blk[2]}` : blk[1]; }
      else if (blk.set) { const v = Object.entries(blk.variant || {}).map(([p, x]) => `${p}=${x}`).join(', '); k = v ? `${blk.set}|${v}` : blk.set; }
      if (k && !keys.includes(k)) keys.push(k);
    }
  }
  console.log(JSON.stringify(keys));
} else if (cmd === 'diff') {
  const m = load(a).fp, c = load(b).fp;
  const changed = Object.keys(c).filter(k => k in m && m[k] !== c[k]);
  const onlyClient = Object.keys(c).filter(k => !(k in m));
  console.log(changed.length ? `Composants retouchés (${changed.length}) :\n${changed.map(k => '  ~ ' + k).join('\n')}` : 'Aucun composant retouché.');
  if (onlyClient.length) console.log(`Absents du maître (${onlyClient.length}) :\n${onlyClient.map(k => '  + ' + k).join('\n')}`);
  console.log(`\nKEYS pour le mode detail :\n${JSON.stringify(changed)}`);
} else if (cmd === 'detail') {
  const m = load(a).detail, c = load(b).detail;
  for (const k of Object.keys(c)) {
    const ma = new Map((m[k] || []).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
    const ca = new Map(c[k].map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
    const lines = [];
    for (const [p, v] of ca) if (ma.get(p) !== v) lines.push(`  ${p || '(racine)'} : ${ma.has(p) ? ma.get(p) : '—'} → ${v}`);
    for (const [p, v] of ma) if (!ca.has(p)) lines.push(`  ${p} : ${v} → —`);
    console.log(`\n${k}\n${lines.join('\n') || '  (aucun écart de propriété)'}`);
  }
} else {
  console.log('usage : node factory/components.mjs keys <slug> | diff <maître.json> <client.json> | detail <maître.json> <client.json>');
  process.exit(1);
}
