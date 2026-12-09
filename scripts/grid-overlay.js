/* Recette : affiche la grille Figma (bouton en bas à droite ou touche G)
   et la résolution de la zone utile + le breakpoint actif (en haut à droite). */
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
  var badge = document.createElement('div');
  badge.className = 'viewport-badge';
  function info() {
    var w = document.documentElement.clientWidth, h = window.innerHeight;
    var bp = w >= 1920 ? '1920' : w >= 1440 ? '1440' : w >= 1024 ? '1024' : '375 (mobile)';
    var n = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--grid-columns'), 10) || 24;
    badge.innerHTML = '<b>' + w + ' × ' + h + '</b><br>Breakpoint ' + bp + '<br>' + n + ' col · 1 col = ' + (w / n).toFixed(1) + ' px';
  }
  function toggle() { overlay.classList.toggle('is-on'); label(); }
  btn.addEventListener('click', toggle);
  document.addEventListener('keydown', function (e) { if ((e.key === 'g' || e.key === 'G') && !e.metaKey && !e.ctrlKey) toggle(); });
  window.addEventListener('resize', function () { sync(); info(); });
  document.body.appendChild(overlay);
  document.body.appendChild(btn);
  document.body.appendChild(badge);
  sync(); label(); info();
})();
