/* Formulaires : remplissage du curseur et message de confirmation (démo, aucun envoi). */
(function () {
  document.querySelectorAll('.field__range').forEach(function (r) {
    function fill() { r.style.setProperty('--pct', ((r.value - r.min) / (r.max - r.min) * 100) + '%'); }
    r.addEventListener('input', fill); fill();
  });
  document.querySelectorAll('.form-block__form[data-demo]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var n = f.querySelector('.form-block__notice');
      if (n) { n.hidden = false; n.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    });
  });
})();
