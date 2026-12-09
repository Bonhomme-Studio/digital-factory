// Digital Factory — liste des pages du fichier dupliqué (use_figma, lecture seule).
// Les pages de travail sont ignorées : nom commençant par "_", "---", "Cover",
// ou contenant "Library". Toutes les autres pages Figma = pages du site, dans l'ordre.
const skip = n => /^(_|---|cover\b)/i.test(n.trim()) || /library/i.test(n);
return figma.root.children.map((p, i) => ({ id: p.id, name: p.name, order: i, site: !skip(p.name) }));
