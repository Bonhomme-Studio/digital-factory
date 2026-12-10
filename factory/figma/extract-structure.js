// Digital Factory — lecture de la STRUCTURE du site (use_figma, lecture seule).
// Organisation du fichier : une page Figma « Library » (composants) et une page « DA »
// (ex. « 01 · DA ») qui contient les planches du site, construites avec les composants.
// Remplacer __PAGE_ID__ par l'id de la page DA (voir list-pages.js). Un seul appel.
//
// Planches : chaque frame de premier niveau (ou rangé dans une section) = une page du site à
// un breakpoint. Les planches d'une même page sont regroupées par nom, après retrait de la
// largeur et du support (« 01 - Homepage - Desktop 1920 », « 01 - Homepage - Mobile 375 »
// → « Homepage ») ; la plus large est lue. Ordre des pages = numéro en tête du nom (« 01 - »),
// sinon position sur le canevas (de gauche à droite, puis de haut en bas).
// Multilingue : code langue en majuscules dans le nom (« 01 - Homepage - EN - Desktop 1920 »).
// Sans code langue, la planche est dans la langue par défaut du site ; aucune planche avec
// code langue = site monolingue. Les versions d'une même page partagent le même numéro.
// Arborescence : « 02.1 - Article » est une page enfant de « 02 - … » (fil d'Ariane, données structurées).
//
// Ne lit que la liste des blocs (composant, variante, éléments masqués), sans les contenus.
// Format : { pages: [{ page, n, lang, frame: { id, w }, frames: [ids], blocks: [[id, composant, "prop=val, …", [masqués]]] }] }
// Enregistrer chaque page dans projects/<slug>/pages/NN-<nom>.json (01 = accueil).
const PAGE_ID = '__PAGE_ID__';

const page = await figma.getNodeByIdAsync(PAGE_ID);
if (!page || page.type !== 'PAGE') return { pageNotFound: PAGE_ID };
await figma.setCurrentPageAsync(page);

const boards = [];
for (const n of page.children) {
  if (n.visible === false) continue;
  if (n.type === 'FRAME') boards.push({ f: n, group: null });
  else if (n.type === 'SECTION') for (const c of n.children) if (c.type === 'FRAME' && c.visible !== false) boards.push({ f: c, group: n.name });
}
const clean = s => s.replace(/[\s\-–—_/|·:]*\(?\b(1920|1440|1280|1024|768|390|375|360|desktop|tablet|mobile)\b\)?[\s\-–—_/|·:]*/gi, ' ').trim();
const groups = new Map();
for (const b of boards) {
  let name = b.f.name;
  const lm = name.match(/(?:^|[\s\-–—_/|·:])(FR|EN|DE|IT|ES|PT|NL|ZH|JA|KO|AR|RU)(?=$|[\s\-–—_/|·:])/);
  const lang = lm ? lm[1].toLowerCase() : null;
  if (lm) name = name.replace(lm[0], ' ');
  name = clean(name).replace(/[\s\-–—_/|·:]+$/, '').replace(/\s*[\-–—]\s*[\-–—]\s*/g, ' - ').trim();
  // Numéro : « 02 » = page de premier niveau, « 02.1 » = page enfant de 02 (fil d'Ariane)
  const nm = name.match(/^(\d+(?:\.\d+)*)\s*[-–—)_]\s*/);
  const num = nm ? nm[1].split('.').map(Number).join('.') : null;
  if (nm) name = name.slice(nm[0].length).trim();
  const key = (name || b.group || b.f.name) + '|' + (lang || '');
  if (!groups.has(key)) groups.set(key, { frames: [], num, lang });
  groups.get(key).frames.push(b.f);
}
const pages = [];
for (const [key, { frames, num, lang }] of groups) {
  const name = key.split('|')[0];
  frames.sort((a, b) => b.width - a.width);
  const frame = frames[0];
  const blocks = [];
  for (const n of frame.children.filter(n => n.visible !== false).slice().sort((a, b) => a.y - b.y)) {
    if (n.type !== 'INSTANCE') { blocks.push([n.id, '!' + n.name, n.type, []]); continue; }
    const main = await n.getMainComponentAsync();
    const inSet = main && main.parent && main.parent.type === 'COMPONENT_SET';
    const hidden = Object.entries(n.componentProperties || {})
      .filter(([, v]) => v.type === 'BOOLEAN' && v.value === false).map(([k]) => k.split('#')[0]);
    blocks.push([n.id, inSet ? main.parent.name : (main ? main.name : n.name), inSet ? main.name : '', hidden]);
  }
  const ax = frame.absoluteTransform[0][2], ay = frame.absoluteTransform[1][2];
  pages.push({ page: name, n: num, ...(lang ? { lang } : {}), frame: { id: frame.id, w: Math.round(frame.width) }, frames: frames.map(f => f.id), blocks, _n: num, _x: ax, _y: ay });
}
const cmpN = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] ?? -1) - (y[i] ?? -1); if (d) return d; } return 0; };
pages.sort((a, b) => (a._n != null && b._n != null ? cmpN(a._n, b._n) : Math.abs(a._x - b._x) > 200 ? a._x - b._x : a._y - b._y));
pages.forEach(p => { delete p._n; delete p._x; delete p._y; });
// Langues regroupées : d'abord la langue par défaut (sans code), puis chaque langue dans l'ordre des pages
pages.sort((a, b) => (a.lang || '').localeCompare(b.lang || '') || 0);
return { pages };
