/* Bloc page texte : sommaire ouvert d'office à partir de 1024px. */
(() => {
  const mq = matchMedia('(min-width: 1024px)');
  const sync = () => document.querySelectorAll('.legal__toc').forEach((d) => { if (mq.matches) d.open = true; });
  sync();
  mq.addEventListener('change', sync);
})();
