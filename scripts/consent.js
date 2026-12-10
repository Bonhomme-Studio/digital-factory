/* ==========================================================================
   Bonhomify — bandeau de cookies (chargé uniquement si le projet utilise Google Analytics)
   Conforme aux recommandations CNIL : refuser aussi simple qu'accepter, rien n'est déposé
   avant le choix, choix conservé 6 mois puis redemandé, modifiable à tout moment
   (bouton « Gérer les cookies » en pied de page).
   Configuration posée par le build : <html data-ga="G-XXXX" data-privacy="mentions-legales.html">
   ========================================================================== */
(function () {
  var KEY = 'df-consent';
  var MAX_AGE = 1000 * 60 * 60 * 24 * 182; // 6 mois
  var root = document.documentElement;
  var ga = root.getAttribute('data-ga');
  if (!ga) return;
  var fr = (root.lang || 'fr').slice(0, 2) === 'fr';
  var T = fr
    ? { text: 'Ce site utilise des cookies de mesure d’audience (Google Analytics) pour comprendre son utilisation. Ils ne sont déposés qu’avec votre accord.', accept: 'Accepter', refuse: 'Refuser', more: 'En savoir plus', manage: 'Gérer les cookies', label: 'Cookies' }
    : { text: 'This site uses audience measurement cookies (Google Analytics) to understand how it is used. They are only set with your consent.', accept: 'Accept', refuse: 'Decline', more: 'Learn more', manage: 'Manage cookies', label: 'Cookies' };

  function read() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || 'null');
      return v && Date.now() - v.t < MAX_AGE ? v.c : null;
    } catch (e) { return null; }
  }
  function save(c) { try { localStorage.setItem(KEY, JSON.stringify({ c: c, t: Date.now() })); } catch (e) {} }

  function loadGA() {
    if (window.__dfGA) return;
    window.__dfGA = true;
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ga);
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', ga, { anonymize_ip: true });
  }
  function clearGA() {
    document.cookie.split(';').forEach(function (c) {
      var name = c.split('=')[0].trim();
      if (/^_ga/.test(name)) {
        var host = location.hostname.split('.');
        for (var i = 0; i < host.length; i++) {
          var d = host.slice(i).join('.');
          document.cookie = name + '=; Max-Age=0; path=/; domain=' + d;
        }
        document.cookie = name + '=; Max-Age=0; path=/';
      }
    });
  }

  var banner;
  function show() {
    if (banner) { banner.hidden = false; banner.querySelector('button').focus(); return; }
    banner = document.createElement('section');
    banner.className = 'consent';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-label', T.label);
    banner.setAttribute('data-mode', 'dark');
    var privacy = root.getAttribute('data-privacy');
    banner.innerHTML =
      '<p class="consent__text t-body-s">' + T.text +
      (privacy ? ' <a class="link" href="' + privacy + '">' + T.more + '</a>' : '') + '</p>' +
      '<div class="consent__actions">' +
      '<button type="button" class="cta cta--outline" data-consent="refuse">' + T.refuse + '</button>' +
      '<button type="button" class="cta" data-consent="accept">' + T.accept + '</button>' +
      '</div>';
    banner.addEventListener('click', function (e) {
      var b = e.target.closest('[data-consent]');
      if (!b) return;
      var ok = b.getAttribute('data-consent') === 'accept';
      save(ok ? 'accept' : 'refuse');
      if (ok) loadGA(); else clearGA();
      banner.hidden = true;
    });
    document.body.appendChild(banner);
  }

  function manageButton() {
    var legal = document.querySelector('[data-component="footer"] [data-element="legal"] ul');
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'consent__manage';
    btn.textContent = T.manage;
    btn.addEventListener('click', show);
    if (legal) { var li = document.createElement('li'); li.appendChild(btn); legal.appendChild(li); }
    else { btn.classList.add('consent__manage--floating'); document.body.appendChild(btn); }
  }

  document.addEventListener('DOMContentLoaded', function () {
    manageButton();
    var c = read();
    if (c === 'accept') loadGA();
    else if (c === null) show();
  });
})();
