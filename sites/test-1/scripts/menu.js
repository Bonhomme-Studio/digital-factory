/* Menu du header : le burger ouvre le panneau (<dialog>), la croix, Échap ou un clic sur le fond le ferment.
   Entrées principales : si le menu n'en a pas, il reprend celles de la navigation du header. */
document.querySelectorAll('[data-component="header"]').forEach((header) => {
  const menu = header.querySelector('.menu');
  const burger = header.querySelector('.header__menu');
  if (!menu || !burger || typeof menu.showModal !== 'function') return;

  const list = menu.querySelector('.menu__primary ul');
  if (list && !list.children.length) {
    header.querySelectorAll('.header__nav a').forEach((a) => {
      const li = document.createElement('li');
      const link = document.createElement('a');
      link.href = a.getAttribute('href') || '#';
      link.className = 't-title-l';
      link.textContent = a.textContent.trim();
      if (a.getAttribute('aria-current')) link.setAttribute('aria-current', a.getAttribute('aria-current'));
      li.append(link);
      list.append(li);
    });
  }

  burger.setAttribute('aria-haspopup', 'dialog');
  burger.setAttribute('aria-expanded', 'false');
  const open = () => { menu.showModal(); burger.setAttribute('aria-expanded', 'true'); };
  const close = () => menu.close();
  burger.addEventListener('click', open);
  menu.addEventListener('close', () => { burger.setAttribute('aria-expanded', 'false'); burger.focus(); });
  menu.querySelector('.menu__close')?.addEventListener('click', close);
  menu.addEventListener('click', (e) => { if (e.target === menu) { const r = menu.getBoundingClientRect(); if (e.clientX > r.right) close(); } });
  menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', close));
});
