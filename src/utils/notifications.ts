import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { CityOption, DailyScheduleResponse, ReminderPrayers, ReminderSettings } from '../types/ramadan';
import { fetchMonthlyImsakiyah, getCachedOrFallbackPrayerTimings } from './prayerApi';
import { getMuadzinUrl } from './sound';

export interface ScheduledPrayerEvent {
  id: number;
  key: keyof ReminderPrayers;
  time: string;
  dateISO: string;
  timestamp: number;
  cityName: string;
  tzLabel: string;
}

interface NativeAlarmEvent {
  id: number;
  title: string;
  body: string;
  timestamp: number;
}

interface AdzanAlarmPlugin {
  schedulePrayers(options: {
    events: NativeAlarmEvent[];
    soundEnabled: boolean;
    muadzinUrl: string;
  }): Promise<{ scheduledCount: number }>;
  testAdzan(options: {
    title: string;
    body: string;
    soundEnabled: boolean;
    muadzinUrl: string;
  }): Promise<void>;
  stopAdzan(): Promise<void>;
  exitApp(): Promise<void>;
  getAppVersion(): Promise<{ versionName: string; versionCode: number }>;
  openExternalUrl(options: { url: string }): Promise<void>;
}

const AdzanAlarm = registerPlugin<AdzanAlarmPlugin>('AdzanAlarm');

const PRAYER_KEYS: (keyof ReminderPrayers)[] = ['Imsak', 'Subuh', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya'];

function formatPrayerTitle(key: keyof ReminderPrayers, cityName: string): string {
  if (key === 'Imsak') return `Waktu Imsak · ${cityName}`;
  if (key === 'Maghrib') return `Berbuka Puasa (Maghrib) · ${cityName}`;
  return `Waktu Sholat ${key} · ${cityName}`;
}

async function ensureUpcomingMonthsCached(city: CityOption, daysAhead: number): Promise<void> {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysAhead);
  const monthsToFetch = new Set<string>([
    `${now.getFullYear()}-${now.getMonth() + 1}`,
    `${end.getFullYear()}-${end.getMonth() + 1}`,
  ]);

  await Promise.all(
    Array.from(monthsToFetch).map((ym) => {
      const [y, m] = ym.split('-').map(Number);
      return fetchMonthlyImsakiyah(city, y, m).catch(() => []);
    })
  );
}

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
        : getCachedOrFallbackPrayerTimings(d, city);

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

export async function syncBackgroundPrayerNotifications(
  city: CityOption,
  todaySchedule: DailyScheduleResponse | null,
  settings: ReminderSettings
): Promise<BackgroundSyncResult> {
  // 1. Native Android APK Path (Exact AlarmManager + Foreground MediaPlayer Service)
  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') {
        const req = await LocalNotifications.requestPermissions();
        if (req.display !== 'granted') {
          return { mode: 'native-apk', scheduledCount: 0 };
        }
      }

      // Cancel any old LocalNotifications schedule so notifications never duplicate
      try {
        const pending = await LocalNotifications.getPending();
        if (pending.notifications.length > 0) {
          await LocalNotifications.cancel({ notifications: pending.notifications });
        }
      } catch {}

      await ensureUpcomingMonthsCached(city, 7);
      const events = buildUpcomingEvents(city, todaySchedule, settings, 7);
      const nativeEvents: NativeAlarmEvent[] = events.map((ev) => ({
        id: ev.id,
        title: formatPrayerTitle(ev.key, ev.cityName),
        body: settings.soundEnabled
          ? `Telah masuk pukul ${ev.time} ${ev.tzLabel}. Ketuk notifikasi atau buka panah untuk menghentikan adzan.`
          : `Telah masuk pukul ${ev.time} ${ev.tzLabel}.`,
        timestamp: ev.timestamp,
      }));

      const res = await AdzanAlarm.schedulePrayers({
        events: nativeEvents,
        soundEnabled: settings.soundEnabled,
        muadzinUrl: getMuadzinUrl(settings.muadzinId),
      });

      return { mode: 'native-apk', scheduledCount: res?.scheduledCount ?? nativeEvents.length };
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
    await ensureUpcomingMonthsCached(city, 2);
    const events = buildUpcomingEvents(city, todaySchedule, settings, 2);

    const payload = {
      enabled: settings.enabled && Notification.permission === 'granted',
      soundEnabled: settings.soundEnabled,
      muadzinId: settings.muadzinId || 'makkah',
      events,
    };

    const targetWorker = reg.active || navigator.serviceWorker.controller;
    if (targetWorker) {
      targetWorker.postMessage({
        type: 'SYNC_PRAYER_SCHEDULE',
        payload,
      });
    }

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

export async function triggerBackgroundTestNotification(
  city: CityOption,
  soundEnabled: boolean = true,
  muadzinId: string = 'makkah'
): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') {
        await LocalNotifications.requestPermissions();
      }
      await AdzanAlarm.testAdzan({
        title: `Uji Suara Adzan · ${city.name}`,
        body: soundEnabled
          ? 'Suara adzan langsung diputar. Ketuk notifikasi atau buka panah untuk menghentikan adzan.'
          : 'Pengingat hening aktif.',
        soundEnabled,
        muadzinUrl: getMuadzinUrl(muadzinId),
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
          muadzinId,
          time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }),
          cityName: city.name,
          tzLabel: city.tzLabel,
        });
      }
    } catch {}
  }
}

export async function stopNativeAdzanPlayback(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await AdzanAlarm.stopAdzan();
  } catch {
    // Ignore
  }
}

export async function exitNativeApp(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await AdzanAlarm.exitApp();
  } catch {
    // Ignore
  }
}

export async function getNativeAppVersion(): Promise<{ versionName: string; versionCode: number } | null> {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    return await AdzanAlarm.getAppVersion();
  } catch {
    return null;
  }
}

export async function openNativeExternalUrl(url: string): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    await AdzanAlarm.openExternalUrl({ url });
    return true;
  } catch {
    return false;
  }
}
