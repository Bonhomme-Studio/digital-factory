/* Bloc data : couleur automatique des jauges selon la valeur (si data-tone absent). */
(function () {
  document.querySelectorAll('.data[data-style="gauge-colored"] .gauge-wrap').forEach(function (g) {
    if (g.dataset.tone) return;
    var v = parseFloat(getComputedStyle(g).getPropertyValue('--value')) || 0;
    g.dataset.tone = v < 50 ? 'error' : v < 80 ? 'warning' : 'success';
  });
})();
