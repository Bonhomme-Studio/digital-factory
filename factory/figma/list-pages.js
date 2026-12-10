// Digital Factory — pages Figma du fichier dupliqué (use_figma, lecture seule).
// Repère la page des planches du site (« DA », ex. « 01 · DA ») et la page « Library ».
return figma.root.children.map(p => ({
  id: p.id, name: p.name,
  role: /\bDA\b/i.test(p.name) ? 'da' : /library/i.test(p.name) ? 'library' : null,
}));
