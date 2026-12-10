// Digital Factory — lecture de la STRUCTURE du site (use_figma, lecture seule).
// Organisation du fichier : une page Figma « Library » (composants) et une page « DA »
// (ex. « 01 · DA ») qui contient les planches du site, construites avec les composants.
// Remplacer __PAGE_ID__ par l'id de la page DA (voir list-pages.js). Un seul appel.
//
// Planches : chaque frame de premier niveau (ou dans une section) = une page du site à un
// breakpoint. Les planches d'une même page sont regroupées par nom, après retrait de la
// largeur (« Accueil - 1920 », « Accueil 375 » → « Accueil ») ou par section ; la plus
// large est lue. Ordre des pages = position sur le canevas (de gauche à droite, puis de haut en bas).
//
// Ne lit que la liste des blocs (composant, variante, éléments masqués), sans les contenus.
// Format : { pages: [{ page, frame: { id, w }, frames: [ids], blocks: [[id, composant, "prop=val, …", [masqués]]] }] }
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
  const key = (b.group || clean(b.f.name) || b.f.name).trim();
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(b.f);
}
const pages = [];
for (const [name, frames] of groups) {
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
  pages.push({ page: name, frame: { id: frame.id, w: Math.round(frame.width) }, frames: frames.map(f => f.id), blocks, _x: ax, _y: ay });
}
pages.sort((a, b) => (Math.abs(a._x - b._x) > 200 ? a._x - b._x : a._y - b._y));
pages.forEach(p => { delete p._x; delete p._y; });
return { pages };
