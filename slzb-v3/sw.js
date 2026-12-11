// ============================================================
// SLZB-Erfolge v3 – Service Worker
// Ermöglicht PWA-Installation und Offline-Grundfunktion
// ============================================================

const CACHE_NAME = 'slzb-erfolge-v3';
const CACHE_VERSION = '1.9.0-20261210-sw-cache-fix'; // Montserrat lokal, VP-Cache, Splitscreen
const FULL_CACHE_NAME = `${CACHE_NAME}-${CACHE_VERSION}`;

// Dateien die beim Installieren gecacht werden (App-Shell)
const BASE_URL = '/slzb-erfolge/slzb-v3/';
const APP_SHELL = [
  BASE_URL,
  BASE_URL + 'index.html',
  BASE_URL + 'style.css',
  BASE_URL + 'app.js',
  BASE_URL + 'backend.js',
  BASE_URL + 'config.js',
  BASE_URL + 'data.js',
  BASE_URL + 'poster.js',
  BASE_URL + 'termine.js',
  BASE_URL + 'user-admin.js',
  BASE_URL + 'supabase.min.js',
  BASE_URL + 'slzb-sport-erfolge-logo.png',
  BASE_URL + 'slzb-logo.png',
  BASE_URL + 'manifest.json',
  BASE_URL + 'icons/icon-192x192.png',
  BASE_URL + 'icons/icon-512x512.png',
  BASE_URL + 'pdf.js',
  BASE_URL + 'sw.js',
  // Lokale Fonts (kein Google Fonts nötig)
  BASE_URL + 'fonts/montserrat.css',
  BASE_URL + 'fonts/Montserrat-Regular.woff2',
  BASE_URL + 'fonts/Montserrat-Bold.woff2',
  BASE_URL + 'fonts/Montserrat-BoldItalic.woff2',
  BASE_URL + 'fonts/Montserrat-ExtraBold.woff2',
  BASE_URL + 'fonts/Montserrat-Black.woff2',
  // Splitscreen + Diashow
  BASE_URL + 'splitscreen.html',
  BASE_URL + 'diashow.html',
];

// VP-Dateien (werden separat gecacht - können sich täglich ändern)
const VP_ROOT = '/slzb-erfolge/';
const VP_FILES = [
  VP_ROOT + 'VP%20heute.html',
  VP_ROOT + 'VP%20morgen.html',
  VP_ROOT + 'VP%20Uebersicht.html',
];

// ── Installation ──────────────────────────────────────────────
self.addEventListener('install', (event) => {
  console.log('[SW] Installiere Version:', FULL_CACHE_NAME);
  event.waitUntil(
    caches.open(FULL_CACHE_NAME).then((cache) => {
      console.log('[SW] App-Shell wird gecacht...');
      // Einzeln cachen damit ein Fehler nicht alles blockiert
      return Promise.allSettled(
        APP_SHELL.map(url =>
          cache.add(url).catch(err =>
            console.warn('[SW] Konnte nicht cachen:', url, err.message)
          )
        )
      );
    }).then(() => {
      console.log('[SW] Installation abgeschlossen');
      return self.skipWaiting();
    })
  );
});

// ── Aktivierung ───────────────────────────────────────────────
self.addEventListener('activate', (event) => {
  console.log('[SW] Aktiviere:', FULL_CACHE_NAME);
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter(name => name.startsWith(CACHE_NAME) && name !== FULL_CACHE_NAME)
          .map(name => {
            console.log('[SW] Lösche alten Cache:', name);
            return caches.delete(name);
          })
      );
    }).then(() => self.clients.claim())
  );
});

// ── Fetch-Strategie ───────────────────────────────────────────
// VP-Dateien: Network-First mit Cache-Fallback (täglich aktuell)
self.addEventListener('message', (event) => {
  if (event.data?.type === 'CACHE_VP') {
    // VP-Dateien manuell cachen (nach erfolgreichem Laden)
    caches.open(FULL_CACHE_NAME + '-vp').then(cache => {
      VP_FILES.forEach(url => {
        fetch(url)
          .then(response => {
            if (
              response &&
              response.ok
            ) {
              return cache
                .put(
                  url,
                  response.clone()
                )
                .catch(error => {
                  console.warn(
                    '[SW] VP-Cache wurde übersprungen:',
                    url,
                    error?.message || error
                  );
                });
            }
          })
          .catch(() => {});
      });
    });
  }
});

self.addEventListener('fetch', (event) => {
  const request =
    event.request;

  let url;

  try {
    url =
      new URL(request.url);
  } catch (error) {
    return;
  }

  /*
   * Nur GET-Anfragen können sinnvoll über die Cache API
   * verarbeitet werden.
   */
  if (request.method !== 'GET') {
    return;
  }

  /*
   * Blob-, data- und Browser-interne Ressourcen niemals
   * über den Service Worker cachen.
   */
  if (
    ![
      'http:',
      'https:'
    ].includes(url.protocol)
  ) {
    return;
  }

  /*
   * Supabase-Anfragen bleiben immer online und werden
   * niemals in den PWA-Cache aufgenommen.
   */
  if (
    url.hostname.includes('supabase.co') ||
    url.hostname.includes('supabase.io')
  ) {
    return;
  }

  /*
   * Dynamische Broadcast-Manifeste existieren nur im
   * localStorage des jeweiligen Browser-Tabs.
   *
   * Diese URLs dürfen weder gelesen noch geschrieben
   * werden, da jede manifestId temporär und individuell ist.
   */
  const isBroadcastPage =
    url.pathname.endsWith(
      '/sports-broadcast.html'
    );

  const isDynamicBroadcast =
    isBroadcastPage &&
    (
      url.searchParams.has('manifestId') ||
      url.searchParams.get('mode') ===
        'manifest'
    );

  if (isDynamicBroadcast) {
    event.respondWith(
      fetch(request)
    );

    return;
  }

  /*
   * Cross-Origin-Inhalte nicht in den App-Cache schreiben.
   * Google-Fonts werden in dieser Installation ohnehin
   * durch lokale Montserrat-Dateien ersetzt.
   */
  if (url.origin !== self.location.origin) {
    return;
  }

  /*
   * Nur sichere, vollständige Antworten cachen.
   */
  function responseKannGecachtWerden(
    response
  ) {
    return Boolean(
      response &&
      response.ok &&
      response.status === 200 &&
      response.type !== 'opaque' &&
      response.type !== 'error'
    );
  }

  /*
   * Cachefehler dürfen niemals den eigentlichen
   * Netzwerkabruf oder die Navigation beschädigen.
   */
  async function sicherImCacheSpeichern(
    cacheName,
    cacheRequest,
    response
  ) {
    if (
      !responseKannGecachtWerden(
        response
      )
    ) {
      return false;
    }

    try {
      const cache =
        await caches.open(
          cacheName
        );

      await cache.put(
        cacheRequest,
        response.clone()
      );

      return true;

    } catch (error) {
      console.warn(
        '[SW] Cache-Schreibvorgang übersprungen:',
        {
          url:
            cacheRequest.url ||
            String(cacheRequest),

          error:
            error?.message ||
            String(error)
        }
      );

      return false;
    }
  }

  /*
   * HTML-Navigationen:
   * Network First, damit Broadcast-Studio und Anwendung
   * nach Deployments nicht auf einer alten HTML-Version
   * hängen bleiben.
   */
  if (
    request.mode === 'navigate' ||
    request.destination === 'document'
  ) {
    event.respondWith(
      (async () => {
        try {
          const networkResponse =
            await fetch(request);

          if (
            responseKannGecachtWerden(
              networkResponse
            ) &&
            !isBroadcastPage
          ) {
            event.waitUntil(
              sicherImCacheSpeichern(
                FULL_CACHE_NAME,
                request,
                networkResponse
              )
            );
          }

          return networkResponse;

        } catch (networkError) {
          const cachedPage =
            await caches.match(
              request
            );

          if (cachedPage) {
            return cachedPage;
          }

          const cachedIndex =
            await caches.match(
              BASE_URL + 'index.html'
            ) ||
            await caches.match(
              BASE_URL
            );

          if (cachedIndex) {
            return cachedIndex;
          }

          return new Response(
            'Die Anwendung ist derzeit offline und die angeforderte Seite ist nicht im Cache verfügbar.',
            {
              status: 503,
              statusText:
                'Service Unavailable',

              headers: {
                'Content-Type':
                  'text/plain; charset=utf-8'
              }
            }
          );
        }
      })()
    );

    return;
  }

  /*
   * Statische Ressourcen:
   * Cache First mit sicherem Hintergrund-Update.
   */
  event.respondWith(
    (async () => {
      const cachedResponse =
        await caches.match(
          request
        );

      if (cachedResponse) {
        event.waitUntil(
          (async () => {
            try {
              const networkResponse =
                await fetch(request);

              await sicherImCacheSpeichern(
                FULL_CACHE_NAME,
                request,
                networkResponse
              );

            } catch (error) {
              /*
               * Hintergrundaktualisierung ist optional.
               * Der vorhandene Cache bleibt verwendbar.
               */
            }
          })()
        );

        return cachedResponse;
      }

      try {
        const networkResponse =
          await fetch(request);

        if (
          responseKannGecachtWerden(
            networkResponse
          )
        ) {
          event.waitUntil(
            sicherImCacheSpeichern(
              FULL_CACHE_NAME,
              request,
              networkResponse
            )
          );
        }

        return networkResponse;

      } catch (networkError) {
        /*
         * respondWith muss immer eine gültige Response
         * erhalten. Niemals undefined zurückgeben.
         */
        return new Response(
          '',
          {
            status: 503,
            statusText:
              'Service Unavailable'
          }
        );
      }
    })()
  );
});


// ── Offline-Seite bei Netzwerkfehler ─────────────────────────
self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') {
    self.skipWaiting();
  }
});
// ── Push-Benachrichtigungen empfangen ─────────────────────────
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data?.json() || {}; } catch(e) {}

  const title   = data.title  || 'SLZB-Erfolge';
  const options = {
    body:    data.body   || 'Neue Benachrichtigung',
    icon:    data.icon   || './icons/icon-192x192.png',
    badge:   data.badge  || './icons/icon-72x72.png',
    tag:     data.tag    || 'slzb-notification',
    renotify: true,
    data:    { url: data.url || './' },
    actions: [
      { action: 'open',  title: '📋 Öffnen'    },
      { action: 'close', title: 'Schließen' }
    ],
    vibrate: [200, 100, 200],
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// ── Klick auf Notification ────────────────────────────────────
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'close') return;

  const targetUrl = event.notification.data?.url || './';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
      // Bereits offenes Fenster fokussieren
      for (const client of clientList) {
        if (client.url.includes('slzb-erfolge') && 'focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      // Neues Fenster öffnen
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
