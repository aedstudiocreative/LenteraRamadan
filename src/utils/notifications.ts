import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { CityOption, DailyScheduleResponse, ReminderPrayers, ReminderSettings } from '../types/ramadan';
import { computeFallbackPrayerTimings } from './prayerApi';

export interface ScheduledPrayerEvent {
  id: number;
  key: keyof ReminderPrayers;
  time: string;
  dateISO: string;
  timestamp: number;
  cityName: string;
  tzLabel: string;
}

const PRAYER_KEYS: (keyof ReminderPrayers)[] = ['Imsak', 'Subuh', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya'];

function buildUpcomingEvents(
  city: CityOption,
  todaySchedule: DailyScheduleResponse | null,
  settings: ReminderSettings,
  daysAhead: number
): ScheduledPrayerEvent[] {
  if (!settings.enabled) return [];
  const events: ScheduledPrayerEvent[] = [];
  const now = new Date();
  const nowMs = now.getTime();

  for (let dOffset = 0; dOffset < daysAhead; dOffset++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dOffset);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const dateISO = `${yyyy}-${mm}-${dd}`;

    const timings =
      dOffset === 0 && todaySchedule?.dateISO === dateISO
        ? todaySchedule.timings
        : computeFallbackPrayerTimings(d, city);

    PRAYER_KEYS.forEach((key, kIdx) => {
      if (!settings.prayers[key]) return;
      const hhmm = timings[key];
      const [h, m] = hhmm.split(':').map(Number);
      const target = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m, 0, 0);
      const ts = target.getTime();
      if (ts <= nowMs + 1500) return;

      events.push({
        id: (dOffset + 1) * 100 + kIdx + 1,
        key,
        time: hhmm,
        dateISO,
        timestamp: ts,
        cityName: city.name,
        tzLabel: city.tzLabel,
      });
    });
  }

  return events;
}

export interface BackgroundSyncResult {
  mode: 'native-apk' | 'sw-trigger' | 'sw-active' | 'unsupported';
  scheduledCount: number;
}

/**
 * Synchronizes exact upcoming prayer alarms with either:
 * 1) Android Native LocalNotifications (when running inside Capacitor APK, works even when app is killed)
 * 2) Browser Service Worker (/sw.js) with TimestampTrigger / PeriodicSync / active timers
 */
export async function syncBackgroundPrayerNotifications(
  city: CityOption,
  todaySchedule: DailyScheduleResponse | null,
  settings: ReminderSettings
): Promise<BackgroundSyncResult> {
  // 1. Native Android APK Path (Capacitor)
  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') {
        const req = await LocalNotifications.requestPermissions();
        if (req.display !== 'granted') {
          return { mode: 'native-apk', scheduledCount: 0 };
        }
      }

      if (Capacitor.getPlatform() === 'android') {
        await LocalNotifications.createChannel({
          id: 'adzan_channel',
          name: 'Pengingat Waktu Sholat & Adzan',
          description: 'Notifikasi suara adzan tepat waktu sholat dan imsak',
          importance: 5,
          visibility: 1,
          sound: settings.soundEnabled ? 'adzan.mp3' : undefined,
          vibration: true,
        });
      }

      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length > 0) {
        await LocalNotifications.cancel({ notifications: pending.notifications });
      }

      const events = buildUpcomingEvents(city, todaySchedule, settings, 7);
      if (events.length === 0) {
        return { mode: 'native-apk', scheduledCount: 0 };
      }

      await LocalNotifications.schedule({
        notifications: events.map((ev) => ({
          id: ev.id,
          title:
            ev.key === 'Imsak'
              ? `Waktu Imsak · ${ev.cityName}`
              : ev.key === 'Maghrib'
                ? `Berbuka Puasa (Maghrib) · ${ev.cityName}`
                : `Waktu Sholat ${ev.key} · ${ev.cityName}`,
          body: `Telah masuk pukul ${ev.time} ${ev.tzLabel}.`,
          channelId: 'adzan_channel',
          sound: settings.soundEnabled ? 'adzan.mp3' : undefined,
          schedule: {
            at: new Date(ev.timestamp),
            allowWhileIdle: true,
          },
        })),
      });

      return { mode: 'native-apk', scheduledCount: events.length };
    } catch {
      return { mode: 'native-apk', scheduledCount: 0 };
    }
  }

  // 2. Web / PWA Service Worker Path
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return { mode: 'unsupported', scheduledCount: 0 };
  }

  try {
    const reg = await navigator.serviceWorker.ready;
    const events = buildUpcomingEvents(city, todaySchedule, settings, 2);

    const payload = {
      enabled: settings.enabled && Notification.permission === 'granted',
      soundEnabled: settings.soundEnabled,
      events,
    };

    const targetWorker = reg.active || navigator.serviceWorker.controller;
    if (targetWorker) {
      targetWorker.postMessage({
        type: 'SYNC_PRAYER_SCHEDULE',
        payload,
      });
    }

    // Register Periodic Background Sync if supported (Chrome PWA)
    const regWithSync = reg as ServiceWorkerRegistration & {
      periodicSync?: { register: (tag: string, opts: { minInterval: number }) => Promise<void> };
    };
    if (regWithSync.periodicSync) {
      regWithSync.periodicSync
        .register('lentera-prayer-check', { minInterval: 15 * 60 * 1000 })
        .catch(() => {});
    }

    const hasTrigger =
      typeof window !== 'undefined' &&
      'Notification' in window &&
      'showTrigger' in Notification.prototype;

    return {
      mode: hasTrigger ? 'sw-trigger' : 'sw-active',
      scheduledCount: payload.enabled ? events.length : 0,
    };
  } catch {
    return { mode: 'unsupported', scheduledCount: 0 };
  }
}

export async function triggerBackgroundTestNotification(city: CityOption): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: 9999,
            title: `Uji Adzan · ${city.name}`,
            body: 'Notifikasi suara adzan berfungsi walau aplikasi ditutup.',
            channelId: 'adzan_channel',
            sound: 'adzan.wav',
            schedule: { at: new Date(Date.now() + 1500), allowWhileIdle: true },
          },
        ],
      });
      return;
    } catch {}
  }

  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.ready;
      const targetWorker = reg.active || navigator.serviceWorker.controller;
      if (targetWorker && Notification.permission === 'granted') {
        targetWorker.postMessage({
          type: 'TEST_NOTIFICATION',
          prayer: 'Maghrib',
          time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }),
          cityName: city.name,
          tzLabel: city.tzLabel,
        });
      }
    } catch {}
  }
}
