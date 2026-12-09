// Digital Factory — extraction des variables Figma.
// À exécuter tel quel avec l'outil Figma `use_figma` (lecture seule) sur le fichier
// dupliqué ; enregistrer le retour JSON dans projects/<slug>/variables.json.
// Format : [{ name, modes: [..], vars: [[nom, type, { mode: valeur }]] }]
//   type : C (couleur), F (nombre), S (texte), B (booléen)
//   valeur : "#rrggbb" | "#rrggbb/0.50" | nombre | texte | "→Nom/De/La/Variable" (alias)
const cols = await figma.variables.getLocalVariableCollectionsAsync();
const hex = x => Math.round(x * 255).toString(16).padStart(2, '0');
const out = [];
for (const c of cols) {
  const vars = [];
  for (const id of c.variableIds) {
    const v = await figma.variables.getVariableByIdAsync(id);
    if (!v) continue;
    const vals = {};
    for (const m of c.modes) {
      const val = v.valuesByMode[m.modeId];
      let s;
      if (val && typeof val === 'object' && val.type === 'VARIABLE_ALIAS') {
        const a = await figma.variables.getVariableByIdAsync(val.id);
        s = '→' + (a ? a.name : val.id);
      } else if (val && typeof val === 'object' && 'r' in val) {
        s = '#' + hex(val.r) + hex(val.g) + hex(val.b) + (val.a !== undefined && val.a < 1 ? '/' + val.a.toFixed(2) : '');
      } else s = val;
      vals[m.name] = s;
    }
    vars.push([v.name, v.resolvedType[0], vals]);
  }
  out.push({ name: c.name, modes: c.modes.map(m => m.name), vars });
}
return out;
