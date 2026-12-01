// ============================================================
// SLZB-Erfolge v3 â€“ Service Worker
// ErmÃ¶glicht PWA-Installation und Offline-Grundfunktion
// ============================================================

const CACHE_NAME = 'slzb-erfolge-v3';
const CACHE_VERSION = '1.8.0-202611281200'; // Montserrat lokal, VP-Cache, Splitscreen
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
  // Lokale Fonts (kein Google Fonts nÃ¶tig)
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

// VP-Dateien (werden separat gecacht - kÃ¶nnen sich tÃ¤glich Ã¤ndern)
const VP_ROOT = '/slzb-erfolge/';
const VP_FILES = [
  VP_ROOT + 'VP%20heute.html',
  VP_ROOT + 'VP%20morgen.html',
  VP_ROOT + 'VP%20Uebersicht.html',
];

// â”€â”€ Installation â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

// â”€â”€ Aktivierung â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
self.addEventListener('activate', (event) => {
  console.log('[SW] Aktiviere:', FULL_CACHE_NAME);
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter(name => name.startsWith(CACHE_NAME) && name !== FULL_CACHE_NAME)
          .map(name => {
            console.log('[SW] LÃ¶sche alten Cache:', name);
            return caches.delete(name);
          })
      );
    }).then(() => self.clients.claim())
  );
});

// â”€â”€ Fetch-Strategie â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// VP-Dateien: Network-First mit Cache-Fallback (tÃ¤glich aktuell)
self.addEventListener('message', (event) => {
  if (event.data?.type === 'CACHE_VP') {
    // VP-Dateien manuell cachen (nach erfolgreichem Laden)
    caches.open(FULL_CACHE_NAME + '-vp').then(cache => {
      VP_FILES.forEach(url => {
        fetch(url).then(r => { if(r.ok) cache.put(url, r); }).catch(() => {});
      });
    });
  }
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Supabase-Anfragen: IMMER online (nie cachen)
  if (url.hostname.includes('supabase.co') ||
      url.hostname.includes('supabase.io')) {
    return; // Netzwerk direkt nutzen
  }

  // Google Fonts: Cache-First
  if (url.hostname.includes('fonts.googleapis.com') ||
      url.hostname.includes('fonts.gstatic.com')) {
    event.respondWith(
      caches.match(event.request).then(cached => {
        if (cached) return cached;
        return fetch(event.request).then(response => {
          const clone = response.clone();
          caches.open(FULL_CACHE_NAME).then(cache => cache.put(event.request, clone));
          return response;
        }).catch(() => cached);
      })
    );
    return;
  }

  // App-Shell & statische Dateien: Cache-First mit Netzwerk-Fallback
  if (event.request.method === 'GET') {
    event.respondWith(
      caches.match(event.request).then(cached => {
        if (cached) {
          // Im Hintergrund aktualisieren (Stale-While-Revalidate)
          fetch(event.request).then(response => {
            if (response && response.status === 200) {
              caches.open(FULL_CACHE_NAME).then(cache =>
                cache.put(event.request, response)
              );
            }
          }).catch(() => {});
          return cached;
        }
        // Nicht im Cache: Netzwerk versuchen
        return fetch(event.request).then(response => {
          if (response && response.status === 200 && event.request.method === 'GET') {
            const clone = response.clone();
            caches.open(FULL_CACHE_NAME).then(cache => cache.put(event.request, clone));
          }
          return response;
        }).catch(() => {
          // Offline-Fallback: Hauptseite zurÃ¼ckgeben
          if (event.request.destination === 'document') {
            return caches.match('./index.html');
          }
        });
      })
    );
  }
});

// â”€â”€ Offline-Seite bei Netzwerkfehler â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') {
    self.skipWaiting();
  }
});
// â”€â”€ Push-Benachrichtigungen empfangen â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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
      { action: 'open',  title: 'ðŸ“‹ Ã–ffnen'    },
      { action: 'close', title: 'SchlieÃŸen' }
    ],
    vibrate: [200, 100, 200],
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// â”€â”€ Klick auf Notification â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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
      // Neues Fenster Ã¶ffnen
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
