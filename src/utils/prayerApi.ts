import { CityOption, DailyScheduleResponse, MonthlyImsakiyahRow, PrayerKey, PrayerTimings } from '../types/ramadan';
import { getHijriDateParts } from './hijri';

const DAILY_CACHE_PREFIX = 'lentera_prayer_daily_v1_';
const MONTH_CACHE_PREFIX = 'lentera_prayer_month_v1_';

function cleanTime(raw: string): string {
  // Aladhan returns "04:32 (WIB)" -> extract "04:32"
  const match = raw.match(/\d{2}:\d{2}/);
  return match ? match[0] : '00:00';
}

export function addMinutesToTime(hhmm: string, deltaMinutes: number): string {
  const [h, m] = hhmm.split(':').map(Number);
  const total = ((h * 60 + m + deltaMinutes) % 1440 + 1440) % 1440;
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Lightweight astronomical solar prayer time approximation (Kemenag RI angles: Fajr 20°, Isha 18°)
 * Used automatically if external API is unreachable or offline.
 */
export function computeFallbackPrayerTimings(date: Date, city: CityOption): PrayerTimings {
  const start = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date.getTime() - start.getTime()) / 86400000);
  const rad = Math.PI / 180;
  const deg = 180 / Math.PI;

  const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1);
  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const latRad = city.lat * rad;
  const solarNoonMinutes = 720 - 4 * city.lng - eqTime + city.tzOffsetHours * 60;

  const hourAngle = (zenithDeg: number) => {
    const cosH =
      (Math.cos(zenithDeg * rad) - Math.sin(latRad) * Math.sin(decl)) /
      (Math.cos(latRad) * Math.cos(decl));
    const clamped = Math.max(-1, Math.min(1, cosH));
    return Math.acos(clamped) * deg * 4;
  };

  const toHHMM = (mins: number) => {
    const rounded = ((Math.round(mins) % 1440) + 1440) % 1440;
    const h = String(Math.floor(rounded / 60)).padStart(2, '0');
    const m = String(rounded % 60).padStart(2, '0');
    return `${h}:${m}`;
  };

  const sunriseOffset = hourAngle(90.833);
  const fajrOffset = hourAngle(110); // 20 deg below horizon (Kemenag)
  const ishaOffset = hourAngle(108); // 18 deg below horizon (Kemenag)

  // Asr (Shafi'i shadow = 1 + tan(|lat - decl|))
  const asrShadowAngle = Math.atan(1 / (1 + Math.tan(Math.abs(latRad - decl)))) * deg;
  const asrOffset = hourAngle(90 - asrShadowAngle);

  const subuh = toHHMM(solarNoonMinutes - fajrOffset);
  const terbit = toHHMM(solarNoonMinutes - sunriseOffset);
  const dhuha = addMinutesToTime(terbit, 22);
  const dzuhur = toHHMM(solarNoonMinutes + 2);
  const ashar = toHHMM(solarNoonMinutes + asrOffset);
  const maghrib = toHHMM(solarNoonMinutes + sunriseOffset + 2);
  const isya = toHHMM(solarNoonMinutes + ishaOffset);
  const imsak = addMinutesToTime(subuh, -10);

  return {
    Imsak: imsak,
    Subuh: subuh,
    Terbit: terbit,
    Dhuha: dhuha,
    Dzuhur: dzuhur,
    Ashar: ashar,
    Maghrib: maghrib,
    Isya: isya,
  };
}

export async function fetchDailyPrayerSchedule(
  city: CityOption,
  date: Date = new Date()
): Promise<DailyScheduleResponse> {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const dateISO = `${yyyy}-${mm}-${dd}`;
  const cacheKey = `${DAILY_CACHE_PREFIX}${city.id}_${dateISO}`;

  try {
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      return JSON.parse(cached) as DailyScheduleResponse;
    }
  } catch {
    // Ignore storage read errors
  }

  const hijriFormatted = getHijriDateParts(date).formatted;
  const dateReadable = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);

  try {
    const url = `https://api.aladhan.com/v1/timings/${dd}-${mm}-${yyyy}?latitude=${city.lat}&longitude=${city.lng}&method=20`;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5500);
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timer);

    if (!res.ok) throw new Error('API error');
    const json = await res.json();
    const t = json?.data?.timings;
    if (!t) throw new Error('Invalid response');

    const subuh = cleanTime(t.Fajr);
    const terbit = cleanTime(t.Sunrise);
    const timings: PrayerTimings = {
      Imsak: t.Imsak ? cleanTime(t.Imsak) : addMinutesToTime(subuh, -10),
      Subuh: subuh,
      Terbit: terbit,
      Dhuha: addMinutesToTime(terbit, 22),
      Dzuhur: cleanTime(t.Dhuhr),
      Ashar: cleanTime(t.Asr),
      Maghrib: cleanTime(t.Maghrib),
      Isya: cleanTime(t.Isha),
    };

    const result: DailyScheduleResponse = {
      dateReadable,
      dateISO,
      hijriFormatted,
      timings,
      source: 'aladhan',
    };

    try {
      localStorage.setItem(cacheKey, JSON.stringify(result));
    } catch {
      // Ignore quota errors
    }

    return result;
  } catch {
    const timings = computeFallbackPrayerTimings(date, city);
    return {
      dateReadable,
      dateISO,
      hijriFormatted,
      timings,
      source: 'fallback',
    };
  }
}

export async function fetchMonthlyImsakiyah(
  city: CityOption,
  year: number,
  month: number // 1..12
): Promise<MonthlyImsakiyahRow[]> {
  const mm = String(month).padStart(2, '0');
  const cacheKey = `${MONTH_CACHE_PREFIX}${city.id}_${year}-${mm}`;

  try {
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      return JSON.parse(cached) as MonthlyImsakiyahRow[];
    }
  } catch {
    // Ignore storage read errors
  }

  try {
    const url = `https://api.aladhan.com/v1/calendar/${year}/${month}?latitude=${city.lat}&longitude=${city.lng}&method=20`;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 7000);
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timer);

    if (!res.ok) throw new Error('Calendar API error');
    const json = await res.json();
    const items = json?.data;
    if (!Array.isArray(items)) throw new Error('Invalid calendar payload');

    const rows: MonthlyImsakiyahRow[] = items.map((entry: any, idx: number) => {
      const dayNum = idx + 1;
      const d = new Date(year, month - 1, dayNum);
      const t = entry.timings || {};
      const subuh = cleanTime(t.Fajr || '04:30');
      const terbit = cleanTime(t.Sunrise || '05:45');

      return {
        day: dayNum,
        dateISO: `${year}-${mm}-${String(dayNum).padStart(2, '0')}`,
        dateReadable: new Intl.DateTimeFormat('id-ID', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        }).format(d),
        hijriDate: getHijriDateParts(d).formatted,
        timings: {
          Imsak: t.Imsak ? cleanTime(t.Imsak) : addMinutesToTime(subuh, -10),
          Subuh: subuh,
          Terbit: terbit,
          Dhuha: addMinutesToTime(terbit, 22),
          Dzuhur: cleanTime(t.Dhuhr || '11:55'),
          Ashar: cleanTime(t.Asr || '15:15'),
          Maghrib: cleanTime(t.Maghrib || '17:58'),
          Isya: cleanTime(t.Isha || '19:10'),
        },
      };
    });

    try {
      localStorage.setItem(cacheKey, JSON.stringify(rows));
    } catch {
      // Ignore quota errors
    }

    return rows;
  } catch {
    const daysInMonth = new Date(year, month, 0).getDate();
    const rows: MonthlyImsakiyahRow[] = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month - 1, day);
      rows.push({
        day,
        dateISO: `${year}-${mm}-${String(day).padStart(2, '0')}`,
        dateReadable: new Intl.DateTimeFormat('id-ID', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        }).format(d),
        hijriDate: getHijriDateParts(d).formatted,
        timings: computeFallbackPrayerTimings(d, city),
      });
    }
    return rows;
  }
}

export interface NextPrayerInfo {
  key: PrayerKey;
  label: string;
  time: string;
  remainingSeconds: number;
  isTomorrow: boolean;
  progressPercent: number;
}

const ORDERED_PRAYERS: { key: PrayerKey; label: string }[] = [
  { key: 'Imsak', label: 'Imsak' },
  { key: 'Subuh', label: 'Subuh' },
  { key: 'Terbit', label: 'Terbit' },
  { key: 'Dhuha', label: 'Dhuha' },
  { key: 'Dzuhur', label: 'Dzuhur' },
  { key: 'Ashar', label: 'Ashar' },
  { key: 'Maghrib', label: 'Maghrib (Berbuka)' },
  { key: 'Isya', label: 'Isya' },
];

export function getNextPrayerInfo(timings: PrayerTimings, now: Date = new Date()): NextPrayerInfo {
  const nowSeconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();

  const checkpoints = ORDERED_PRAYERS.map((item) => {
    const [h, m] = timings[item.key].split(':').map(Number);
    return {
      ...item,
      time: timings[item.key],
      seconds: h * 3600 + m * 60,
    };
  });

  for (let i = 0; i < checkpoints.length; i++) {
    if (checkpoints[i].seconds > nowSeconds) {
      const prevSeconds = i === 0 ? 0 : checkpoints[i - 1].seconds;
      const span = Math.max(1, checkpoints[i].seconds - prevSeconds);
      const elapsed = Math.max(0, nowSeconds - prevSeconds);
      return {
        key: checkpoints[i].key,
        label: checkpoints[i].label,
        time: checkpoints[i].time,
        remainingSeconds: checkpoints[i].seconds - nowSeconds,
        isTomorrow: false,
        progressPercent: Math.min(100, Math.round((elapsed / span) * 100)),
      };
    }
  }

  // After Isya -> next is tomorrow's Imsak
  const first = checkpoints[0];
  const remainingSeconds = 86400 - nowSeconds + first.seconds;
  const lastSeconds = checkpoints[checkpoints.length - 1].seconds;
  const span = 86400 - lastSeconds + first.seconds;
  const elapsed = nowSeconds - lastSeconds;

  return {
    key: first.key,
    label: first.label,
    time: first.time,
    remainingSeconds,
    isTomorrow: true,
    progressPercent: Math.min(100, Math.round((elapsed / Math.max(1, span)) * 100)),
  };
}

export function formatCountdownHMS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const h = String(Math.floor(clamped / 3600)).padStart(2, '0');
  const m = String(Math.floor((clamped % 3600) / 60)).padStart(2, '0');
  const s = String(clamped % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}
