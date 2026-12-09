/* Bloc map : construit l'iframe OpenStreetMap à partir de data-lat / data-lon / data-zoom. */
(function () {
  document.querySelectorAll('.map__frame[data-lat][data-lon]').forEach(function (el) {
    var lat = parseFloat(el.dataset.lat), lon = parseFloat(el.dataset.lon);
    var z = parseInt(el.dataset.zoom || '15', 10);
    var d = 360 / Math.pow(2, z);                  // demi-largeur approximative en degrés
    var bbox = [lon - d, lat - d / 2, lon + d, lat + d / 2].map(function (n) { return n.toFixed(5); }).join(',');
    var f = document.createElement('iframe');
    f.title = el.dataset.label || 'Carte';
    f.loading = 'lazy';
    f.src = 'https://www.openstreetmap.org/export/embed.html?bbox=' + bbox + '&layer=mapnik&marker=' + lat + ',' + lon;
    el.prepend(f);
    var a = el.querySelector('.map__link');
    if (a) a.href = 'https://www.openstreetmap.org/?mlat=' + lat + '&mlon=' + lon + '#map=' + z + '/' + lat + '/' + lon;
  });
})();
