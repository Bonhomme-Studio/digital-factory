/* Bloc push · style slider : flèches, points, glissement tactile. */
(function () {
  document.querySelectorAll('.push[data-style="slider"]').forEach(function (push) {
    var track = push.querySelector('.push__track');
    var slides = track.children;
    var dots = push.querySelectorAll('.push__dot');
    var i = 0;
    function go(n) {
      i = (n + slides.length) % slides.length;
      track.style.transform = 'translateX(' + (-100 * i) + '%)';
      dots.forEach(function (d, k) { d.setAttribute('aria-current', k === i ? 'true' : 'false'); });
    }
    push.querySelector('.push__arrow--prev').addEventListener('click', function () { go(i - 1); });
    push.querySelector('.push__arrow--next').addEventListener('click', function () { go(i + 1); });
    dots.forEach(function (d, k) { d.addEventListener('click', function () { go(k); }); });
    var x0 = null;
    track.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    track.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 40) go(dx < 0 ? i + 1 : i - 1);
      x0 = null;
    });
    go(0);
  });
})();
