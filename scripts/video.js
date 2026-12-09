/* Bloc vidéo : bouton lecture → lance la vidéo et affiche les contrôles natifs.
   Pour une iframe (YouTube / Vimeo), mettre l'URL dans data-src sur l'iframe :
   elle n'est chargée qu'au clic (avec autoplay=1). */
document.querySelectorAll('[data-component="video"] .video__player').forEach((player) => {
  const btn = player.querySelector('.video__play');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const video = player.querySelector('video');
    const iframe = player.querySelector('iframe[data-src]');
    if (video) {
      video.controls = true;
      video.play().catch(() => {});
    } else if (iframe) {
      const url = new URL(iframe.dataset.src, location.href);
      url.searchParams.set('autoplay', '1');
      iframe.src = url.toString();
    }
    player.classList.add('is-playing');
  });
});
