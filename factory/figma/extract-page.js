// Digital Factory — extraction du contenu d'une page Figma (use_figma, lecture seule).
// Remplacer __PAGE_ID__ par l'id de la page (voir list-pages.js) ou __FRAME_ID__ par
// l'id d'un frame précis. Un appel par page, lancés en parallèle.
// Enregistrer le retour dans projects/<slug>/pages/NN-<nom>.json (01 = accueil).
//
// Règles de lecture :
//  - frame source = le frame de premier niveau le plus large de la page (1920, sinon 1440) ;
//  - chaque INSTANCE enfant directe du frame = un bloc, ordonné de haut en bas (y) ;
//  - bloc identifié par le nom de son component set (header, hero, editorial…) ;
//  - textes et images visibles, dans l'ordre visuel, avec le texte d'origine du
//    composant maître (`d`) qui sert à les replacer dans le gabarit HTML.
// Format compact (le retour use_figma est limité à 64 Ko) :
//  strings = table des textes ; texte = [i_texte, x, y, w, h, i_origine?] ;
//  image = [imageHash, x, y, w, h]. Coordonnées relatives au bloc.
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

const parseVariant = name => {
  const o = {};
  for (const part of String(name).split(',')) {
    const i = part.indexOf('=');
    if (i > 0) o[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return o;
};
const r1 = v => Math.round(v);
const strings = [], sidx = new Map();
const S = str => { if (!sidx.has(str)) { sidx.set(str, strings.length); strings.push(str); } return sidx.get(str); };

const blocks = [];
const children = frame.children.filter(n => n.visible !== false).slice().sort((a, b) => a.y - b.y);
for (const inst of children) {
  if (inst.type !== 'INSTANCE') { blocks.push({ name: inst.name, type: inst.type, skipped: true }); continue; }
  const main = await inst.getMainComponentAsync();
  const set = main && main.parent && main.parent.type === 'COMPONENT_SET' ? main.parent : null;
  const variant = parseVariant(main ? main.name : '');
  const booleans = {};
  for (const [k, v] of Object.entries(inst.componentProperties || {})) {
    if (v.type === 'BOOLEAN') booleans[k.split('#')[0]] = v.value;
  }
  const ib = inst.absoluteBoundingBox;
  const texts = [], images = [];
  // Parcours parallèle instance / composant maître : même arborescence,
  // ce qui donne pour chaque texte son contenu d'origine (`d`).
  const walk = (n, m) => {
    if (n.visible === false) return;
    const b = n.absoluteBoundingBox;
    const box = b ? [r1(b.x - ib.x), r1(b.y - ib.y), r1(b.width), r1(b.height)] : [0, 0, 0, 0];
    if (n.type === 'TEXT') {
      // origine omise si identique au texte (allège l'export)
      const d = m && m.type === 'TEXT' ? m.characters : null;
      texts.push(d !== null && d !== n.characters ? [S(n.characters), ...box, S(d)] : [S(n.characters), ...box]);
      return;
    }
    if ('fills' in n && Array.isArray(n.fills)) {
      const f = n.fills.find(f => f.type === 'IMAGE' && f.visible !== false && f.imageHash);
      if (f) images.push([f.imageHash, ...box]);
    }
    if ('children' in n) n.children.forEach((c, i) => walk(c, m && 'children' in m ? m.children[i] : null));
  };
  inst.children.forEach((c, i) => walk(c, main && main.children ? main.children[i] : null));
  const vis = a => a.sort((p, q) => (Math.abs(p[2] - q[2]) <= 4 ? p[1] - q[1] : p[2] - q[2]));
  blocks.push({
    id: inst.id, layer: inst.name, set: set ? set.name : (main ? main.name : inst.name),
    variant, booleans, w: r1(inst.width), h: r1(inst.height),
    texts: vis(texts), images: vis(images),
  });
}
return { page: pageName, frame: { id: frame.id, name: frame.name, w: r1(frame.width), h: r1(frame.height) }, strings, blocks };
