const CACHE_NAME = 'lentera-ramadan-v10';
const BASE_PATH = new URL('./', self.registration.scope).pathname;
const STATIC_ASSETS = [
  `${BASE_PATH}manifest.webmanifest`,
  `${BASE_PATH}icon.svg`,
  `${BASE_PATH}pwa-192x192.png`,
  `${BASE_PATH}pwa-512x512.png`,
  `${BASE_PATH}audio/adzan_notif.ogg`,
  `${BASE_PATH}data/doa-katalog.json`,
  `${BASE_PATH}data/mutiara-islami.json`,
];

const DB_NAME = 'lentera-sw-schedule';
const STORE_NAME = 'schedule';

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveScheduleToDb(payload) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(payload, 'current');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function readScheduleFromDb() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get('current');
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache Vite dev module files or HMR endpoints
  if (
    url.pathname.startsWith(`${BASE_PATH}src/`) ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    return;
  }

  // Cache-first only for static media & large Doa catalog
  const isStaticMedia =
    url.pathname.startsWith(`${BASE_PATH}audio/`) ||
    url.pathname.startsWith(`${BASE_PATH}data/`) ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.svg');

  if (isStaticMedia) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // Network-first (bypassing HTTP cache) for HTML, JS, CSS so updates appear immediately
  event.respondWith(
    fetch(event.request, { cache: 'no-store' })
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(event.request).then((c) => c || caches.match(`${BASE_PATH}index.html`)))
  );
});

let activeTimers = [];

function clearScheduledTimers() {
  for (const id of activeTimers) {
    clearTimeout(id);
  }
  activeTimers = [];
}

async function showPrayerNotification(eventItem) {
  const title =
    eventItem.key === 'Imsak'
      ? `Waktu Imsak · ${eventItem.cityName}`
      : eventItem.key === 'Maghrib'
        ? `Waktu Berbuka Puasa (Maghrib) · ${eventItem.cityName}`
        : `Waktu Sholat ${eventItem.key} · ${eventItem.cityName}`;

  const body = `Pukul ${eventItem.time} ${eventItem.tzLabel}. Ketuk notifikasi atau buka panah untuk menghentikan suara adzan.`;

  await self.registration.showNotification(title, {
    body,
    icon: `${BASE_PATH}pwa-192x192.png`,
    badge: `${BASE_PATH}pwa-192x192.png`,
    tag: `prayer-${eventItem.dateISO}-${eventItem.key}`,
    renotify: true,
    requireInteraction: true,
    vibrate: [300, 150, 300, 150, 400],
    data: {
      url: `${BASE_PATH}?adzan=1&prayer=${encodeURIComponent(eventItem.key)}&muadzin=${encodeURIComponent(eventItem.muadzinId || 'makkah')}`,
      key: eventItem.key,
      muadzinId: eventItem.muadzinId || 'makkah',
    },
    actions: [
      { action: 'stop-adzan', title: 'Hentikan Adzan' },
      { action: 'dismiss', title: 'Tutup' },
    ],
  });

  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const client of clients) {
    client.postMessage({
      type: 'TRIGGER_ADZAN',
      prayer: eventItem.key,
      time: eventItem.time,
      muadzinId: eventItem.muadzinId || 'makkah',
    });
  }
}

async function scheduleAllEvents(payload) {
  clearScheduledTimers();
  if (!payload || !payload.enabled || !Array.isArray(payload.events)) return;

  const now = Date.now();
  const supportsTrigger = typeof self.TimestampTrigger !== 'undefined';

  if (supportsTrigger && self.registration.getNotifications) {
    try {
      const existing = await self.registration.getNotifications({ includeTriggered: true });
      for (const n of existing) {
        if (n.tag && n.tag.startsWith('prayer-')) n.close();
      }
    } catch {}
  }

  for (const item of payload.events) {
    const delta = item.timestamp - now;
    if (delta <= 0 || delta > 48 * 3600 * 1000) continue;

    if (supportsTrigger) {
      try {
        const title =
          item.key === 'Imsak'
            ? `Waktu Imsak · ${item.cityName}`
            : item.key === 'Maghrib'
              ? `Waktu Berbuka Puasa (Maghrib) · ${item.cityName}`
              : `Waktu Sholat ${item.key} · ${item.cityName}`;

        await self.registration.showNotification(title, {
          body: `Pukul ${item.time} ${item.tzLabel}. Ketuk notifikasi atau buka panah untuk menghentikan suara adzan.`,
          icon: `${BASE_PATH}pwa-192x192.png`,
          badge: `${BASE_PATH}pwa-192x192.png`,
          tag: `prayer-${item.dateISO}-${item.key}`,
          showTrigger: new self.TimestampTrigger(item.timestamp),
          vibrate: [300, 150, 300],
          data: {
            url: `${BASE_PATH}?adzan=1&prayer=${encodeURIComponent(item.key)}&muadzin=${encodeURIComponent(payload.muadzinId || 'makkah')}`,
            key: item.key,
            muadzinId: payload.muadzinId || 'makkah',
          },
          actions: [
            { action: 'stop-adzan', title: 'Hentikan Adzan' },
            { action: 'dismiss', title: 'Tutup' },
          ],
        });
      } catch {}
    }

    if (delta <= 12 * 3600 * 1000) {
      const tId = setTimeout(() => {
        showPrayerNotification({ ...item, muadzinId: payload.muadzinId || 'makkah' });
      }, delta);
      activeTimers.push(tId);
    }
  }
}

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data) return;

  if (data.type === 'SYNC_PRAYER_SCHEDULE') {
    event.waitUntil(
      saveScheduleToDb(data.payload)
        .then(() => scheduleAllEvents(data.payload))
        .catch(() => {})
    );
  } else if (data.type === 'TEST_NOTIFICATION') {
    event.waitUntil(
      showPrayerNotification({
        key: data.prayer || 'Maghrib',
        muadzinId: data.muadzinId || 'makkah',
        time: data.time || '18:00',
        cityName: data.cityName || 'Malangbong, Garut',
        tzLabel: data.tzLabel || 'WIB',
        dateISO: 'test',
      })
    );
  }
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'lentera-prayer-check') {
    event.waitUntil(
      readScheduleFromDb().then((payload) => {
        if (!payload || !payload.enabled || !Array.isArray(payload.events)) return;
        const now = Date.now();
        for (const item of payload.events) {
          if (Math.abs(item.timestamp - now) <= 120000) {
            return showPrayerNotification(item);
          }
        }
      })
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        client.postMessage({ type: 'STOP_ADZAN' });
      }
      if (event.action === 'stop-adzan' || event.action === 'dismiss') {
        return;
      }
      for (const client of clients) {
        if ('focus' in client) {
          return client.focus();
        }
      }
    })
  );
});
