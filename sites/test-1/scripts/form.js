/* Formulaires : remplissage du curseur, envoi vers le service configuré (data-endpoint),
   message de confirmation ; en recette du starter (data-demo), aucun envoi. */
(function () {
  document.querySelectorAll('.field__range').forEach(function (r) {
    function fill() { r.style.setProperty('--pct', ((r.value - r.min) / (r.max - r.min) * 100) + '%'); }
    r.addEventListener('input', fill); fill();
  });
  // Envoi réel (sites générés) : action = service d'envoi, réponse JSON attendue.
  document.querySelectorAll('form[data-endpoint]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = f.querySelector('[type="submit"], button:not([type])');
      var notice = f.querySelector('.form-block__notice');
      if (btn) btn.disabled = true;
      fetch(f.action, { method: 'POST', body: new FormData(f), headers: { Accept: 'application/json' } })
        .then(function (r) {
          if (!r.ok) throw new Error(r.status);
          f.reset();
          if (notice) { notice.hidden = false; notice.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
        })
        .catch(function () {
          var fr = (document.documentElement.lang || 'fr').slice(0, 2) === 'fr';
          alert(fr ? 'L’envoi a échoué. Merci de réessayer dans un instant.' : 'Sending failed. Please try again shortly.');
        })
        .finally(function () { if (btn) btn.disabled = false; });
    });
  });
  document.querySelectorAll('.form-block__form[data-demo]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var n = f.querySelector('.form-block__notice');
      if (n) { n.hidden = false; n.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    });
  });
})();
