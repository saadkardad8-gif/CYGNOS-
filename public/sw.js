/* Service worker du club CYGNOS : quand le site est injoignable (réseau coupé, serveur arrêté, erreur 502/503/504 de l'hébergeur),
   il affiche la page « hors ligne », qui recharge le site toute seule dès qu'il répond de nouveau.
   Il ne met rien d'autre en cache : pages, API et données restent toujours celles du serveur. */
var CACHE = 'cygnos-hors-ligne-v2';
var PAGE = '/hors-ligne.html';
var OBLIGATOIRES = [PAGE, '/hors-ligne.css', '/hors-ligne.js'];
var OPTIONNELS = ['/images/cygnos-loup-logo.webp'];
var DELAI_MAX_MS = 10000;      // au-delà, on considère le site injoignable

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(OBLIGATOIRES.map(function (u) { return new Request(u, { cache: 'reload' }); }))
        .then(function () { return Promise.all(OPTIONNELS.map(function (u) { return cache.add(new Request(u, { cache: 'reload' })).catch(function () {}); })); });
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (noms) { return Promise.all(noms.filter(function (n) { return n.indexOf('cygnos-hors-ligne-') === 0 && n !== CACHE; }).map(function (n) { return caches.delete(n); })); })
      .then(function () { return self.clients.claim(); })
  );
});

function pageHorsLigne() {
  return caches.open(CACHE).then(function (cache) { return cache.match(PAGE); }).then(function (rep) {
    if (!rep) return new Response('Le site est momentanément injoignable. Réessayez dans un instant.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    return rep.text().then(function (html) {
      return new Response(html, { status: 503, statusText: 'Service Unavailable', headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
    });
  });
}

// Fichiers de la page « hors ligne » : réseau d'abord, mais si le site est éteint (ou répond 5xx), on les sert depuis le cache.
function depuisCache(chemin) {
  return caches.open(CACHE).then(function (cache) { return cache.match(chemin); }).then(function (rep) { return rep || Response.error(); });
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin === self.location.origin && (OBLIGATOIRES.concat(OPTIONNELS)).indexOf(url.pathname) !== -1 && req.mode !== 'navigate') {
    event.respondWith(fetch(req).then(function (rep) { return rep.ok ? rep : depuisCache(url.pathname); }, function () { return depuisCache(url.pathname); }));
    return;
  }
  if (req.mode !== 'navigate') return;     // seules les pages sont concernées, jamais l'API ni les autres fichiers
  event.respondWith((function () {
    var arret = new AbortController();
    var minuteur = setTimeout(function () { arret.abort(); }, DELAI_MAX_MS);
    return fetch(req, { signal: arret.signal }).then(function (rep) {
      clearTimeout(minuteur);
      // 502/503/504 : l'hébergeur répond à la place du site arrêté ou en cours de redémarrage.
      if (rep.status === 502 || rep.status === 503 || rep.status === 504) return pageHorsLigne();
      return rep;
    }, function () { clearTimeout(minuteur); return pageHorsLigne(); });
  })());
});

// Notifications : un nouvel événement est publié sur le site.
self.addEventListener('push', function (event) {
  var d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = {}; }
  event.waitUntil(self.registration.showNotification(String(d.titre || 'CYGNOS').slice(0, 100), {
    body: String(d.corps || '').slice(0, 160),
    icon: '/icons/icone-192.png', badge: '/icons/icone-192.png',
    tag: 'cygnos-evenement', renotify: true,
    data: { url: typeof d.url === 'string' ? d.url : '/' }
  }));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var cible = self.location.origin + '/';
  try { var u = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin); if (u.origin === self.location.origin) cible = u.href; } catch (e) {}
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (fenetres) {
    for (var i = 0; i < fenetres.length; i++) {
      if (fenetres[i].url.indexOf(self.location.origin) === 0 && 'focus' in fenetres[i]) {
        return fenetres[i].focus().then(function (f) { return f && 'navigate' in f ? f.navigate(cible) : undefined; });
      }
    }
    return self.clients.openWindow(cible);
  }));
});
