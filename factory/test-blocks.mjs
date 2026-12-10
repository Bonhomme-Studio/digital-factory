#!/usr/bin/env node
// Digital Factory — test de non-régression du starter.
//
//   node factory/test-blocks.mjs [référence]      (défaut : dernière version du CHANGELOG)
//
// Rend les 27 pages de recette (blocks/*.html) à 1440 et 375 px, dans l'état actuel du dépôt et
// dans la version de référence (extraite à part avec git worktree), puis compare pixel à pixel.
// Rapport : écart en % par bloc et par largeur ; images des différences dans /tmp/df-test/.
// À lancer avant chaque modification du starter qui doit être publiée (nouvelle version).
// Code de sortie 1 si un bloc dépasse le seuil (0,5 % de pixels différents).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTDIR = path.join(os.tmpdir(), 'df-test');
const THRESHOLD = 0.5; // % de pixels différents toléré
const WIDTHS = [1440, 375];
const sh = cmd => execSync(cmd, { cwd: ROOT, encoding: 'utf8' }).trim();

// Référence par défaut : dernière version du CHANGELOG (« (commit xxxxxxx) »), sinon dernier tag.
const fromLog = (fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8').match(/\(commit ([0-9a-f]{7,40})\)/) || [])[1];
const ref = process.argv[2] || fromLog || sh('git tag --sort=-v:refname | head -1');
if (!ref) { console.error('Aucune version taguée : préciser une référence (commit ou tag).'); process.exit(1); }
const BASE = path.join(os.tmpdir(), `df-base-${ref.replace(/[^\w.-]/g, '_')}`);
if (!fs.existsSync(BASE)) sh(`git worktree add --detach "${BASE}" ${ref}`);
fs.rmSync(OUTDIR, { recursive: true, force: true });
fs.mkdirSync(OUTDIR, { recursive: true });

let chromium;
for (const p of ['playwright', '/opt/npm-tools/node_modules/playwright/index.mjs']) { try { chromium = (await import(p)).chromium; break; } catch {} }
const browser = await chromium.launch(fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome' } : {});

async function shot(dir, file, width) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.route(/^https?:/, r => r.abort()); // pas de réseau : rendu déterministe
  await page.goto(pathToFileURL(path.join(dir, 'blocks', file)).href);
  await page.addStyleTag({ content: '*{animation:none!important;transition:none!important;caret-color:transparent!important}' });
  await page.waitForTimeout(300);
  const buf = await page.screenshot({ fullPage: true });
  await ctx.close();
  return PNG.sync.read(buf);
}

const files = fs.readdirSync(path.join(ROOT, 'blocks')).filter(f => f.endsWith('.html')).sort();
const rows = [];
let failed = 0;
for (const f of files) {
  if (!fs.existsSync(path.join(BASE, 'blocks', f))) { rows.push(`➕ ${f} : nouveau bloc (pas de référence)`); continue; }
  const cells = [];
  for (const w of WIDTHS) {
    const a = await shot(BASE, f, w), b = await shot(ROOT, f, w);
    if (a.height !== b.height) {
      cells.push(`${w}px : hauteur ${a.height} → ${b.height}`);
      failed++;
      continue;
    }
    const diff = new PNG({ width: a.width, height: a.height });
    const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.02 });
    const pct = (n / (a.width * a.height)) * 100;
    if (pct > 0) fs.writeFileSync(path.join(OUTDIR, `${f.replace('.html', '')}-${w}.png`), PNG.sync.write(diff));
    if (pct > THRESHOLD) failed++;
    cells.push(`${w}px : ${pct.toFixed(2)} %`);
  }
  const bad = cells.some(c => /hauteur/.test(c) || parseFloat(c.split(': ')[1]) > THRESHOLD);
  rows.push(`${bad ? '⚠️' : '✅'} ${f} — ${cells.join(' · ')}`);
}
await browser.close();
console.log(`Comparaison avec ${ref}\n\n${rows.join('\n')}\n\n${failed ? `${failed} écart(s) au-delà de ${THRESHOLD} % : vérifier les images dans ${OUTDIR}` : 'Aucune régression.'}`);
process.exit(failed ? 1 : 0);
