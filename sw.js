// Versión dinámica - se actualiza con cada deploy
const APP_VERSION = '1.0.2';
const CACHE_NAME = `barberapp-${APP_VERSION}`;

const urlsToCache = [
  '/',
  '/index.html',
  '/manifest.json',
  '/offline.html',
  '/icons/icon-72.png',
  '/icons/icon-96.png',
  '/icons/icon-128.png',
  '/icons/icon-144.png',
  '/icons/icon-152.png',
  '/icons/icon-192.png',
  '/icons/icon-256.png',
  '/icons/icon-384.png',
  '/icons/icon-512.png',
  'https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js',
  'https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js'
];

// Instalación
self.addEventListener('install', event => {
  console.log(`[ServiceWorker] Instalando versión ${APP_VERSION}...`);
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('[ServiceWorker] Cache abierto');
        return cache.addAll(urlsToCache);
      })
      .then(() => self.skipWaiting())
  );
});

// Activación - Limpia caches antiguos
self.addEventListener('activate', event => {
  console.log(`[ServiceWorker] Activando versión ${APP_VERSION}...`);
  event.waitUntil(
    caches.keys()
      .then(keyList => {
        return Promise.all(keyList.map(key => {
          if (key !== CACHE_NAME) {
            console.log('[ServiceWorker] Eliminando cache antiguo:', key);
            return caches.delete(key);
          }
        }));
      })
      .then(() => {
        console.log('[ServiceWorker] Notificando a clientes sobre nueva versión');
        return clients.claim();
      })
      .then(() => {
        // Notificar a todos los clientes que hay una nueva versión
        clients.matchAll().then(clients => {
          clients.forEach(client => {
            client.postMessage('newVersionAvailable');
          });
        });
      })
  );
});

// Fetch - Network First con fallback a cache
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') {
    event.respondWith(fetch(event.request));
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (response && response.status === 200 && response.type === 'basic') {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then(cache => {
            cache.put(event.request, responseClone);
          });
        }
        return response;
      })
      .catch(() => {
        return caches.match(event.request)
          .then(response => {
            if (response) return response;
            if (event.request.mode === 'navigate') {
              return caches.match('/offline.html');
            }
            return new Response('Recurso no disponible offline', {
              status: 503,
              statusText: 'Service Unavailable'
            });
          });
      })
  );
});

// Escuchar mensajes
self.addEventListener('message', event => {
  if (event.data === 'skipWaiting') {
    self.skipWaiting();
  }
});

console.log(`[ServiceWorker] Versión ${APP_VERSION} cargada`);