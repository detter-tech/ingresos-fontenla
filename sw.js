/* App: queda guardada en el celular y abre sin señal. Al publicar cambios, subir el número de versión. */
importScripts('cola.js');
var CACHE = 'ingresos-app-1', ARCH = ['./', 'index.html', 'cola.js', 'manifest.webmanifest', 'icono-192.png', 'icono-512.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ARCH); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x.indexOf('ingresos-') === 0 && x !== CACHE; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true }).then(function (r) { return r || fetch(e.request); }));
});
self.addEventListener('sync', function (e) { if (e.tag === 'fichadas') e.waitUntil(enviarTodo()); });
