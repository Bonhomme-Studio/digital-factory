// Digital Factory — comparaison des composants utilisés avec ceux du maître (use_figma, lecture seule).
// Les composants de la Library peuvent être retouchés dans le fichier dupliqué (marges, espacements,
// typo…) : les variables ne suffisent pas. On compare donc les seuls composants utilisés par les
// planches (clés « set|variante » tirées de la structure), plus les composants qu'ils contiennent
// (boutons, cartes…).
// MODE 'fp'     : empreinte courte de chaque composant → { fp: { clé: hash } } (quelques centaines d'octets).
//                 Lancer le même script sur le maître et sur le fichier dupliqué, comparer les empreintes.
// MODE 'detail' : propriétés à plat des seules clés qui diffèrent → { detail: { clé: [lignes] } },
//                 sur les deux fichiers ; les écarts deviennent des surcharges CSS du projet.
// Propriétés prises en compte : auto-layout, marges, espacements, tailles fixes, rayons, contours,
// remplissages et variables liées, typographie, effets, visibilité, structure.
const MODE = '__MODE__';
const KEYS = __KEYS__;

const page = figma.root.children.find(p => /library/i.test(p.name));
if (!page) return { error: 'page Library introuvable' };
await figma.setCurrentPageAsync(page);

const varName = {};
const vname = async id => {
  if (!(id in varName)) { const v = await figma.variables.getVariableByIdAsync(id); varName[id] = v ? v.name : id; }
  return varName[id];
};
const r = v => (typeof v === 'number' ? Math.round(v * 100) / 100 : v);
const paint = async p => {
  if (!p || p.visible === false) return null;
  const b = p.boundVariables && p.boundVariables.color ? '$' + (await vname(p.boundVariables.color.id)) : null;
  if (p.type === 'SOLID') return b || `#${[p.color.r, p.color.g, p.color.b].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('')}/${r(p.opacity ?? 1)}`;
  if (p.type === 'IMAGE') return 'IMAGE:' + p.scaleMode;
  return p.type;
};
const PROPS = ['layoutMode', 'layoutWrap', 'paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom', 'itemSpacing', 'counterAxisSpacing',
  'primaryAxisAlignItems', 'counterAxisAlignItems', 'layoutSizingHorizontal', 'layoutSizingVertical', 'layoutPositioning', 'layoutGrow',
  'minWidth', 'maxWidth', 'cornerRadius', 'strokeWeight', 'opacity', 'clipsContent', 'textAlignHorizontal', 'textCase', 'textDecoration'];
async function describe(n, path, out) {
  if (n.visible === false) { out.push(`${path}.visible=false`); return; }
  out.push(`${path}.type=${n.type}`);
  for (const k of PROPS) if (k in n && n[k] !== figma.mixed && n[k] !== undefined && n[k] !== null && n[k] !== 0 && n[k] !== '') out.push(`${path}.${k}=${r(n[k])}`);
  if ('layoutSizingHorizontal' in n && n.layoutSizingHorizontal === 'FIXED') out.push(`${path}.w=${r(n.width)}`);
  if ('layoutSizingVertical' in n && n.layoutSizingVertical === 'FIXED') out.push(`${path}.h=${r(n.height)}`);
  const bv = n.boundVariables || {};
  for (const [k, v] of Object.entries(bv)) {
    if (k === 'fills' || k === 'strokes') continue;
    const list = Array.isArray(v) ? v : [v];
    const names = []; for (const x of list) if (x && x.id) names.push(await vname(x.id));
    if (names.length) out.push(`${path}.$${k}=${names.join('+')}`);
  }
  if ('fills' in n && Array.isArray(n.fills)) { const f = []; for (const p of n.fills) { const s = await paint(p); if (s) f.push(s); } if (f.length) out.push(`${path}.fills=${f.join(',')}`); }
  if ('strokes' in n && Array.isArray(n.strokes)) { const f = []; for (const p of n.strokes) { const s = await paint(p); if (s) f.push(s); } if (f.length) out.push(`${path}.strokes=${f.join(',')}`); }
  if (n.type === 'TEXT') {
    if (n.fontName !== figma.mixed) out.push(`${path}.font=${n.fontName.family}/${n.fontName.style}`);
    if (n.fontSize !== figma.mixed) out.push(`${path}.fontSize=${r(n.fontSize)}`);
    if (n.lineHeight !== figma.mixed && n.lineHeight.unit !== 'AUTO') out.push(`${path}.lineHeight=${r(n.lineHeight.value)}${n.lineHeight.unit === 'PERCENT' ? '%' : ''}`);
    if (n.letterSpacing !== figma.mixed && n.letterSpacing.value) out.push(`${path}.letterSpacing=${r(n.letterSpacing.value)}${n.letterSpacing.unit === 'PERCENT' ? '%' : ''}`);
    if (n.textStyleId && n.textStyleId !== figma.mixed) { const st = await figma.getStyleByIdAsync(n.textStyleId); if (st) out.push(`${path}.textStyle=${st.name}`); }
  }
  if (n.type === 'INSTANCE') { const m = await n.getMainComponentAsync(); if (m) out.push(`${path}.instanceOf=${m.parent && m.parent.type === 'COMPONENT_SET' ? m.parent.name + '|' + m.name : m.name}`); }
  if ('effects' in n && n.effects.length) out.push(`${path}.effects=${n.effects.filter(e => e.visible !== false).map(e => e.type + ':' + r(e.radius || 0)).join(',')}`);
  if ('children' in n) for (let i = 0; i < n.children.length; i++) await describe(n.children[i], `${path}/${i}`, out);
}
const hash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };

const comps = page.findAllWithCriteria({ types: ['COMPONENT'] });
const keyOf = c => (c.parent && c.parent.type === 'COMPONENT_SET' ? `${c.parent.name}|${c.name}` : c.name);
const byKey = new Map(comps.map(c => [keyOf(c), c]));
const fp = {}, detail = {}, missing = [];
// Les variantes des autres breakpoints (1440, 375…) des mêmes composants sont comparées aussi.
const noBp = k => k.replace(/(^|\|)([^|]*)$/, (m, a, v) => a + v.split(',').map(x => x.trim()).filter(x => !/^breakpoint=/i.test(x)).join(', '));
const wantedBase = new Set(KEYS.map(noBp));
const queue = [...new Set([...KEYS, ...[...byKey.keys()].filter(k => wantedBase.has(noBp(k)))])], seen = new Set();
while (queue.length) {
  const key = queue.shift();
  if (seen.has(key)) continue;
  seen.add(key);
  const c = byKey.get(key);
  if (!c) { missing.push(key); continue; }
  const out = []; await describe(c, '', out);
  if (MODE === 'detail') detail[key] = out;
  else {
    fp[key] = hash(out.join('\n'));
    for (const l of out) { const m = l.match(/\.instanceOf=(.+)$/); if (m && !seen.has(m[1])) queue.push(m[1]); }
  }
}
return MODE === 'detail' ? { detail, missing } : { fp, missing };
