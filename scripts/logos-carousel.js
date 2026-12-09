/* Bloc logos · carrousel : flèches, points, glisser à la souris (le doigt utilise le défilement natif). */
(function () {
  document.querySelectorAll('.logos[data-columns="carousel"]').forEach(function (block) {
    var track = block.querySelector('.logos__track');
    var dotsWrap = block.querySelector('.logos__dots');
    function pages() { return Math.max(1, Math.ceil((track.scrollWidth - 2) / track.clientWidth)); }
    function page() { return Math.round(track.scrollLeft / track.clientWidth); }
    function buildDots() {
      dotsWrap.innerHTML = '';
      for (var k = 0; k < pages(); k++) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'logos__dot'; b.setAttribute('aria-label', 'Page ' + (k + 1));
        (function (k) { b.addEventListener('click', function () { go(k); }); })(k);
        dotsWrap.appendChild(b);
      }
      sync();
    }
    function sync() {
      var p = page();
      dotsWrap.querySelectorAll('.logos__dot').forEach(function (d, k) { d.setAttribute('aria-current', k === p ? 'true' : 'false'); });
    }
    function go(p) {
      p = Math.max(0, Math.min(pages() - 1, p));
      track.scrollTo({ left: p * track.clientWidth, behavior: 'smooth' });
    }
    block.querySelector('.logos__arrow--prev').addEventListener('click', function () { go(page() - 1); });
    block.querySelector('.logos__arrow--next').addEventListener('click', function () { go(page() + 1); });
    track.addEventListener('scroll', function () { window.requestAnimationFrame(sync); });

    var drag = null;
    track.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      drag = { x0: e.clientX, s0: track.scrollLeft, moved: 0 };
      track.classList.add('is-dragging');
    });
    window.addEventListener('pointermove', function (e) {
      if (!drag) return;
      drag.moved = e.clientX - drag.x0;
      track.scrollLeft = drag.s0 - drag.moved;
    });
    window.addEventListener('pointerup', function () {
      if (!drag) return;
      var moved = drag.moved, start = Math.round(drag.s0 / track.clientWidth);
      track.classList.remove('is-dragging');
      drag = null;
      if (Math.abs(moved) > 40) go(start + (moved < 0 ? 1 : -1)); else go(start);
    });

    window.addEventListener('resize', buildDots);
    buildDots();
  });
})();
