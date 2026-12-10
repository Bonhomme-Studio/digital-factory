/* Bloc testimonials · slider on : carte active centrée, voisines estompées.
   Navigation : points, clic sur une carte, swipe tactile et glisser-déposer à la souris. */
(function () {
  var FADE = [1, .8, .6, .5];
  document.querySelectorAll('.testimonials[data-slider="on"]').forEach(function (block) {
    var viewport = block.querySelector('.testimonials__viewport');
    var track = block.querySelector('.testimonials__track');
    var cards = Array.prototype.slice.call(track.children);
    var dots = block.querySelectorAll('.testimonials__dot');
    var i = Math.floor(cards.length / 2);
    var base = 0;            // translation de la carte active
    var drag = null;         // { x0, moved }
    var justDragged = false;

    function offsetFor(n) {
      var c = cards[n];
      return viewport.clientWidth / 2 - (c.offsetLeft + c.offsetWidth / 2);
    }
    function paint(n) {
      cards.forEach(function (card, k) {
        card.style.opacity = FADE[Math.min(Math.abs(k - n), FADE.length - 1)];
        card.setAttribute('aria-hidden', k === n ? 'false' : 'true');
      });
      dots.forEach(function (d, k) { d.setAttribute('aria-current', k === n ? 'true' : 'false'); });
    }
    function go(n) {
      i = Math.max(0, Math.min(cards.length - 1, n));
      base = offsetFor(i);
      track.style.transition = '';
      track.style.transform = 'translateX(' + base + 'px)';
      paint(i);
    }
    function nearest(x) {   // carte la plus proche du centre pour une translation x
      var best = i, dist = Infinity;
      cards.forEach(function (c, k) {
        var d = Math.abs(offsetFor(k) - x);
        if (d < dist) { dist = d; best = k; }
      });
      return best;
    }

    /* Glisser (souris, doigt, stylet) */
    track.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      drag = { x0: e.clientX, moved: 0, id: e.pointerId };
      track.style.transition = 'none';
      track.style.cursor = 'grabbing';
    });
    window.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      drag.moved = e.clientX - drag.x0;
      if (Math.abs(drag.moved) > 4 && !track.hasPointerCapture(drag.id)) track.setPointerCapture(drag.id);
      var x = base + drag.moved;
      track.style.transform = 'translateX(' + x + 'px)';
      paint(nearest(x));
    });
    function end(e) {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      var moved = drag.moved;
      track.style.cursor = '';
      drag = null;
      if (Math.abs(moved) > 4) {
        justDragged = true;
        var target = nearest(base + moved);
        if (target === i && Math.abs(moved) > 40) target = i + (moved < 0 ? 1 : -1);  // petit swipe
        go(target);
      } else {
        go(i);
      }
    }
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);

    /* Clic sur une carte (ignoré juste après un glisser) */
    cards.forEach(function (c, k) {
      c.addEventListener('click', function (e) {
        if (justDragged) { e.preventDefault(); justDragged = false; return; }
        go(k);
      });
      c.addEventListener('dragstart', function (e) { e.preventDefault(); });
    });
    dots.forEach(function (d, k) { d.addEventListener('click', function () { go(k); }); });

    /* Clavier */
    viewport.setAttribute('tabindex', '0');
    viewport.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') go(i - 1);
      if (e.key === 'ArrowRight') go(i + 1);
    });

    window.addEventListener('resize', function () { go(i); });
    go(i);
  });
})();
