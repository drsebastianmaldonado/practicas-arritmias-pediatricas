// Service worker del banco: permite instalarlo como app y que lo ya visto se pueda abrir sin conexión.
// Solo funciona cuando el banco se sirve por HTTPS (o localhost); en un archivo abierto directamente (file://) no corre.
// Si cambiás casos.js, index.html u otro archivo del "esqueleto", subí CACHE_VERSION para que se actualice en todos.
const CACHE_VERSION = 'v218';
const CACHE_ESQUELETO = 'banco-esqueleto-' + CACHE_VERSION;
// Imágenes y otros archivos grandes: se guardan a medida que se ven, o todas juntas con "Usar sin internet" (Fascículos).
// Su nombre NO lleva la versión: así lo descargado no se borra cada vez que se publica algo nuevo.
const CACHE_DATOS = 'banco-datos';

const ESQUELETO = [
  './', './index.html', './manifest.json',
  './casos.js', './recursos.js', './valores.js', './scores.js', './parametros_z.js', './glosario.js',
  './registro.js', './diagnosticos.js', './patrones.js', './semana.js', './semana_archivo.js', './taquicardias.js', './drogas.js',
  './iconos/icon-192.png', './iconos/icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_ESQUELETO).then(c => c.addAll(ESQUELETO)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_ESQUELETO && k !== CACHE_DATOS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;
  // cirius/ (aviso de mudanza del juego) y monedas/ son otros sitios: el banco no los toca ni los guarda en su caché.
  if (req.url.includes('/cirius/') || req.url.includes('/monedas/')) return;
  // Videos: el navegador los pide por tramos (Range) y esas respuestas parciales no se pueden guardar en la caché: los dejamos pasar directo.
  if (req.headers.has('range') || /\.(mp4|webm)(\?|$)/i.test(req.url)) return;
  // El esqueleto (HTML/JS del banco): PRIMERO la red, así con internet siempre se ve lo último que se publicó; solo si
  // no hay conexión se usa la copia guardada. (Antes buscaba en la copia guardada sin fijarse la versión: por eso
  // podía quedar mostrando una versión vieja aunque CACHE_VERSION cambiara.)
  if (ESQUELETO.some(p => req.url.endsWith(p.replace('./', '/'))) || req.mode === 'navigate') {
    // cache:'no-cache' = preguntar siempre al servidor si hay versión nueva (si no, el navegador puede reusar su copia hasta 10 min)
    e.respondWith(
      fetch(new Request(req.url, { cache: 'no-cache' })).then(res => { if (res.ok) caches.open(CACHE_ESQUELETO).then(c => c.put(req, res.clone())); return res; })
        .catch(() => caches.match(req, { cacheName: CACHE_ESQUELETO }).then(r => r || caches.match('./index.html', { cacheName: CACHE_ESQUELETO })))
    );
    return;
  }
  // El resto (imágenes de casos, etc.): igual, de la red primero y se va guardando para la próxima vez que no haya conexión.
  e.respondWith(
    fetch(req).then(res => { if (res.ok) caches.open(CACHE_DATOS).then(c => c.put(req, res.clone())); return res; })
      .catch(() => caches.match(req, { cacheName: CACHE_DATOS }))
  );
});
