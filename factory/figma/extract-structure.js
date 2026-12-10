// Digital Factory — lecture de la STRUCTURE d'une page Figma (use_figma, lecture seule).
// Ne lit que la liste des blocs (composant, variante, éléments masqués), sans les
// contenus : quelques centaines d'octets par page, c'est l'étape la plus économique.
// Remplacer __PAGE_ID__ (voir list-pages.js) ou __FRAME_ID__. Un appel par page, en parallèle.
// Enregistrer le retour dans projects/<slug>/pages/NN-<nom>.json (01 = accueil).
// Format : { page, frame: { id, w }, blocks: [[id, composant, "prop=val, …", ["booléen masqué", …]]] }
const PAGE_ID = '__PAGE_ID__';
const FRAME_ID = '__FRAME_ID__';

let frame = null, pageName = null;
if (!FRAME_ID.startsWith('__')) {
  frame = await figma.getNodeByIdAsync(FRAME_ID);
  let p = frame; while (p && p.type !== 'PAGE') p = p.parent; pageName = p ? p.name : null;
} else {
  const page = await figma.getNodeByIdAsync(PAGE_ID);
  if (!page || page.type !== 'PAGE') return { pageNotFound: PAGE_ID };
  await figma.setCurrentPageAsync(page);
  pageName = page.name;
  const frames = page.children.filter(n => n.type === 'FRAME' && n.visible !== false);
  frames.sort((a, b) => b.width - a.width || a.y - b.y);
  frame = frames[0] || null;
}
if (!frame || !('children' in frame)) return { page: pageName, error: 'aucun frame' };

const blocks = [];
for (const n of frame.children.filter(n => n.visible !== false).slice().sort((a, b) => a.y - b.y)) {
  if (n.type !== 'INSTANCE') { blocks.push([n.id, '!' + n.name, n.type, []]); continue; }
  const main = await n.getMainComponentAsync();
  const set = main && main.parent && main.parent.type === 'COMPONENT_SET' ? main.parent.name : (main ? main.name : n.name);
  const hidden = Object.entries(n.componentProperties || {})
    .filter(([, v]) => v.type === 'BOOLEAN' && v.value === false).map(([k]) => k.split('#')[0]);
  blocks.push([n.id, set, main && main.parent && main.parent.type === 'COMPONENT_SET' ? main.name : '', hidden]);
}
return { page: pageName, frame: { id: frame.id, w: Math.round(frame.width) }, blocks };
