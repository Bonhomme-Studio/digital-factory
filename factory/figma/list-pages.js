// Digital Factory — pages Figma du fichier dupliqué (use_figma, lecture seule).
// Repère la page « Library » et la page des planches du site (« 01 - DA », « 01 », « 01 · DA »…) :
// la première page dont le nom commence par un numéro ou contient « DA ».
return figma.root.children.map(p => ({
  id: p.id, name: p.name,
  role: /library/i.test(p.name) ? 'library' : (/^\s*\d+/.test(p.name) || /\bDA\b/i.test(p.name)) ? 'da' : null,
}));
