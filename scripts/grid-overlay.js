/* Recette : affiche la grille Figma. Bouton en bas à droite ou touche G. */
(function () {
  var overlay = document.createElement('div');
  overlay.className = 'grid-overlay is-on';
  for (var i = 0; i < 24; i++) overlay.appendChild(document.createElement('span'));
  var btn = document.createElement('button');
  btn.className = 'grid-toggle';
  btn.type = 'button';
  function label() { btn.textContent = overlay.classList.contains('is-on') ? 'Masquer la grille (G)' : 'Afficher la grille (G)'; }
  function sync() {
    var n = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--grid-columns'), 10) || 24;
    Array.prototype.forEach.call(overlay.children, function (s, i) { s.style.display = i < n ? '' : 'none'; });
  }
  function toggle() { overlay.classList.toggle('is-on'); label(); }
  btn.addEventListener('click', toggle);
  document.addEventListener('keydown', function (e) { if ((e.key === 'g' || e.key === 'G') && !e.metaKey && !e.ctrlKey) toggle(); });
  window.addEventListener('resize', sync);
  document.body.appendChild(overlay);
  document.body.appendChild(btn);
  sync(); label();
})();
