import { INDONESIAN_CITIES } from '../data/cities';
import { CityOption, DailyScheduleResponse, MonthlyImsakiyahRow, PrayerKey, PrayerTimings } from '../types/ramadan';
import { getHijriDateParts } from './hijri';

const DAILY_CACHE_PREFIX = 'lentera_prayer_daily_v3_';
const MONTH_CACHE_PREFIX = 'lentera_prayer_month_v3_';

function cleanTime(raw: string): string {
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
 * Resolves the official Kemenag RI Kab/Kota ID (myquran/Bimas Islam) for predefined cities
 * and nearby GPS coordinates (within ~70 km) so even saved GPS locations stay aligned.
 */
export function resolveCityKemenagId(city: CityOption): string | undefined {
  if (city.kemenagId) return city.kemenagId;

  const exact = INDONESIAN_CITIES.find((c) => c.id === city.id);
  if (exact?.kemenagId) return exact.kemenagId;

  let nearest: CityOption | null = null;
  let minDist = Infinity;
  for (const c of INDONESIAN_CITIES) {
    const dist = Math.hypot(c.lat - city.lat, c.lng - city.lng);
    if (dist < minDist) {
      minDist = dist;
      nearest = c;
    }
  }
  if (nearest?.kemenagId && minDist <= 0.65) {
    return nearest.kemenagId;
  }
  return undefined;
}

/**
 * Astronomical solar prayer time calculation calibrated with Kemenag RI Ihtiyat margins
 * (Fajr 20° +3m, Sunrise -3m, Dhuha +30m, Dhuhr +4m, Asr +3m, Maghrib +4m, Isha 18° +3m).
 * Used automatically if official Kemenag & Aladhan APIs are unreachable or offline.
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

  const subuh = toHHMM(solarNoonMinutes - fajrOffset + 3);
  const terbit = toHHMM(solarNoonMinutes - sunriseOffset - 3);
  const dhuha = addMinutesToTime(terbit, 30);
  const dzuhur = toHHMM(solarNoonMinutes + 4);
  const ashar = toHHMM(solarNoonMinutes + asrOffset + 3);
  const maghrib = toHHMM(solarNoonMinutes + sunriseOffset + 4);
  const isya = toHHMM(solarNoonMinutes + ishaOffset + 3);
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

function getMonthCacheKey(city: CityOption, year: number, month: number): string {
  const mm = String(month).padStart(2, '0');
  const kemenagId = resolveCityKemenagId(city);
  const scope = kemenagId ? `kemenag_${kemenagId}` : city.id;
  return `${MONTH_CACHE_PREFIX}${scope}_${year}-${mm}`;
}

export function getCachedOrFallbackPrayerTimings(date: Date, city: CityOption): PrayerTimings {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const yyyy = String(year);
  const mm = String(month).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const dateISO = `${yyyy}-${mm}-${dd}`;

  try {
    const rawMonth = localStorage.getItem(getMonthCacheKey(city, year, month));
    if (rawMonth) {
      const rows = JSON.parse(rawMonth) as MonthlyImsakiyahRow[];
      const match = rows.find((r) => r.dateISO === dateISO);
      if (match?.timings) return match.timings;
    }

    const dailyKey = `${DAILY_CACHE_PREFIX}${city.id}_${dateISO}`;
    const rawDaily = localStorage.getItem(dailyKey);
    if (rawDaily) {
      const parsed = JSON.parse(rawDaily) as DailyScheduleResponse;
      if (parsed?.timings) return parsed.timings;
    }
  } catch {
    // Ignore storage read errors
  }

  return computeFallbackPrayerTimings(date, city);
}

async function fetchKemenagMonthlyRows(
  kemenagId: string,
  year: number,
  month: number
): Promise<MonthlyImsakiyahRow[] | null> {
  const mm = String(month).padStart(2, '0');
  try {
    const url = `https://api.myquran.com/v2/sholat/jadwal/${kemenagId}/${year}/${mm}`;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 6000);
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timer);

    if (!res.ok) return null;
    const json = await res.json();
    const items = json?.data?.jadwal;
    if (!json?.status || !Array.isArray(items) || items.length === 0) return null;

    return items.map((entry: any, idx: number) => {
      const dateISO = typeof entry.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(entry.date)
        ? entry.date
        : `${year}-${mm}-${String(idx + 1).padStart(2, '0')}`;
      const [yNum, mNum, dNum] = dateISO.split('-').map(Number);
      const d = new Date(yNum, mNum - 1, dNum);

      const subuh = cleanTime(entry.subuh || '04:04');
      const terbit = cleanTime(entry.terbit || '05:20');

      return {
        day: dNum,
        dateISO,
        dateReadable: new Intl.DateTimeFormat('id-ID', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        }).format(d),
        hijriDate: getHijriDateParts(d).formatted,
        timings: {
          Imsak: entry.imsak ? cleanTime(entry.imsak) : addMinutesToTime(subuh, -10),
          Subuh: subuh,
          Terbit: terbit,
          Dhuha: entry.dhuha ? cleanTime(entry.dhuha) : addMinutesToTime(terbit, 30),
          Dzuhur: cleanTime(entry.dzuhur || '11:47'),
          Ashar: cleanTime(entry.ashar || '15:14'),
          Maghrib: cleanTime(entry.maghrib || '18:08'),
          Isya: cleanTime(entry.isya || '19:19'),
        },
      };
    });
  } catch {
    return null;
  }
}

const EQURAN_KABKOTA_MAP: Record<string, { provinsi: string; kabkota: string }> = {
  '1208': { provinsi: 'Jawa Barat', kabkota: 'Kab. Garut' },
  '1227': { provinsi: 'Jawa Barat', kabkota: 'Kota Tasikmalaya' },
  '1218': { provinsi: 'Jawa Barat', kabkota: 'Kab. Tasikmalaya' },
  '1217': { provinsi: 'Jawa Barat', kabkota: 'Kab. Sumedang' },
  '1205': { provinsi: 'Jawa Barat', kabkota: 'Kab. Ciamis' },
  '1219': { provinsi: 'Jawa Barat', kabkota: 'Kota Bandung' },
  '1301': { provinsi: 'DKI Jakarta', kabkota: 'Kota Jakarta' },
  '1638': { provinsi: 'Jawa Timur', kabkota: 'Kota Surabaya' },
  '1505': { provinsi: 'DI Yogyakarta', kabkota: 'Kota Yogyakarta' },
  '1433': { provinsi: 'Jawa Tengah', kabkota: 'Kota Semarang' },
  '1221': { provinsi: 'Jawa Barat', kabkota: 'Kota Bekasi' },
  '1107': { provinsi: 'Banten', kabkota: 'Kota Tangerang' },
  '1225': { provinsi: 'Jawa Barat', kabkota: 'Kota Depok' },
  '1222': { provinsi: 'Jawa Barat', kabkota: 'Kota Bogor' },
  '1634': { provinsi: 'Jawa Timur', kabkota: 'Kota Malang' },
  '1434': { provinsi: 'Jawa Tengah', kabkota: 'Kota Surakarta' },
  '1224': { provinsi: 'Jawa Barat', kabkota: 'Kota Cirebon' },
  '1106': { provinsi: 'Banten', kabkota: 'Kota Serang' },
  '0228': { provinsi: 'Sumatera Utara', kabkota: 'Kota Medan' },
  '0119': { provinsi: 'Aceh', kabkota: 'Kota Banda Aceh' },
  '0314': { provinsi: 'Sumatera Barat', kabkota: 'Kota Padang' },
  '0412': { provinsi: 'Riau', kabkota: 'Kota Pekanbaru' },
  '0816': { provinsi: 'Sumatera Selatan', kabkota: 'Kota Palembang' },
  '0506': { provinsi: 'Kepulauan Riau', kabkota: 'Kota Batam' },
  '0610': { provinsi: 'Jambi', kabkota: 'Kota Jambi' },
  '1014': { provinsi: 'Lampung', kabkota: 'Kota Bandar Lampung' },
  '2013': { provinsi: 'Kalimantan Barat', kabkota: 'Kota Pontianak' },
  '2214': { provinsi: 'Kalimantan Tengah', kabkota: 'Kota Palangka Raya' },
  '1709': { provinsi: 'Bali', kabkota: 'Kota Denpasar' },
  '1810': { provinsi: 'Nusa Tenggara Barat', kabkota: 'Kota Mataram' },
  '1922': { provinsi: 'Nusa Tenggara Timur', kabkota: 'Kota Kupang' },
  '2622': { provinsi: 'Sulawesi Selatan', kabkota: 'Kota Makassar' },
  '2308': { provinsi: 'Kalimantan Timur', kabkota: 'Kota Balikpapan' },
  '2310': { provinsi: 'Kalimantan Timur', kabkota: 'Kota Samarinda' },
  '2113': { provinsi: 'Kalimantan Selatan', kabkota: 'Kota Banjarmasin' },
  '2914': { provinsi: 'Sulawesi Utara', kabkota: 'Kota Manado' },
  '2813': { provinsi: 'Sulawesi Tengah', kabkota: 'Kota Palu' },
  '2717': { provinsi: 'Sulawesi Tenggara', kabkota: 'Kota Kendari' },
  '3110': { provinsi: 'Maluku', kabkota: 'Kota Ambon' },
  '3209': { provinsi: 'Maluku Utara', kabkota: 'Kota Ternate' },
  '3329': { provinsi: 'Papua', kabkota: 'Kota Jayapura' },
  '3413': { provinsi: 'Papua Barat Daya', kabkota: 'Kota Sorong' },
};

async function fetchEquranKemenagMonthlyRows(
  kemenagId: string,
  year: number,
  month: number
): Promise<MonthlyImsakiyahRow[] | null> {
  const target = EQURAN_KABKOTA_MAP[kemenagId];
  if (!target) return null;
  const mm = String(month).padStart(2, '0');
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 6500);
    const res = await fetch('https://equran.id/api/v2/shalat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provinsi: target.provinsi,
        kabkota: target.kabkota,
        bulan: month,
        tahun: year,
      }),
      signal: controller.signal,
    });
    window.clearTimeout(timer);

    if (!res.ok) return null;
    const json = await res.json();
    const items = json?.data?.jadwal;
    if (json?.code !== 200 || !Array.isArray(items) || items.length === 0) return null;

    return items.map((entry: any, idx: number) => {
      const dateISO =
        typeof entry.tanggal_lengkap === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(entry.tanggal_lengkap)
          ? entry.tanggal_lengkap
          : `${year}-${mm}-${String(idx + 1).padStart(2, '0')}`;
      const [yNum, mNum, dNum] = dateISO.split('-').map(Number);
      const d = new Date(yNum, mNum - 1, dNum);

      const subuh = cleanTime(entry.subuh || '04:05');
      const terbit = cleanTime(entry.terbit || '05:20');

      return {
        day: dNum,
        dateISO,
        dateReadable: new Intl.DateTimeFormat('id-ID', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        }).format(d),
        hijriDate: getHijriDateParts(d).formatted,
        timings: {
          Imsak: entry.imsak ? cleanTime(entry.imsak) : addMinutesToTime(subuh, -10),
          Subuh: subuh,
          Terbit: terbit,
          Dhuha: entry.dhuha ? cleanTime(entry.dhuha) : addMinutesToTime(terbit, 30),
          Dzuhur: cleanTime(entry.dzuhur || '11:48'),
          Ashar: cleanTime(entry.ashar || '15:14'),
          Maghrib: cleanTime(entry.maghrib || '18:08'),
          Isya: cleanTime(entry.isya || '19:20'),
        },
      };
    });
  } catch {
    return null;
  }
}

export async function fetchDailyPrayerSchedule(
  city: CityOption,
  date: Date = new Date()
): Promise<DailyScheduleResponse> {
  const yyyy = date.getFullYear();
  const month = date.getMonth() + 1;
  const mm = String(month).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const dateISO = `${yyyy}-${mm}-${dd}`;
  const kemenagId = resolveCityKemenagId(city);
  const cacheKey = `${DAILY_CACHE_PREFIX}${kemenagId ? `kemenag_${kemenagId}` : city.id}_${dateISO}`;

  try {
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached) as DailyScheduleResponse;
      if (!kemenagId || parsed.source === 'kemenag') {
        return parsed;
      }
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

  // 1. Primary: Official Kemenag RI (Bimas Islam via myquran.com)
  if (kemenagId) {
    try {
      const monthRows = await fetchMonthlyImsakiyah(city, yyyy, month);
      const todayRow = monthRows.find((r) => r.dateISO === dateISO);
      if (todayRow) {
        const result: DailyScheduleResponse = {
          dateReadable,
          dateISO,
          hijriFormatted,
          timings: todayRow.timings,
          source: 'kemenag',
        };
        try {
          localStorage.setItem(cacheKey, JSON.stringify(result));
        } catch {
          // Ignore quota errors
        }
        return result;
      }
    } catch {
      // Fall through to Aladhan
    }
  }

  // 2. Secondary: Aladhan Method 20 (Kemenag RI) + Official Ihtiyat Tune
  try {
    const url = `https://api.aladhan.com/v1/timings/${dd}-${mm}-${yyyy}?latitude=${city.lat}&longitude=${city.lng}&method=20&tune=3,3,-4,4,3,3,0,2,0`;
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
      Dhuha: addMinutesToTime(terbit, 30),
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

    if (!kemenagId) {
      try {
        localStorage.setItem(cacheKey, JSON.stringify(result));
      } catch {
        // Ignore quota errors
      }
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
  const cacheKey = getMonthCacheKey(city, year, month);

  try {
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      return JSON.parse(cached) as MonthlyImsakiyahRow[];
    }
  } catch {
    // Ignore storage read errors
  }

  // 1. Primary: Official Kemenag RI monthly schedule (myquran -> equran backup)
  const kemenagId = resolveCityKemenagId(city);
  if (kemenagId) {
    const kemenagRows =
      (await fetchKemenagMonthlyRows(kemenagId, year, month)) ||
      (await fetchEquranKemenagMonthlyRows(kemenagId, year, month));
    if (kemenagRows && kemenagRows.length > 0) {
      try {
        localStorage.setItem(cacheKey, JSON.stringify(kemenagRows));
      } catch {
        // Ignore quota errors
      }
      return kemenagRows;
    }
  }

  // 2. Secondary: Aladhan monthly calendar with Kemenag RI Ihtiyat Tune
  try {
    const url = `https://api.aladhan.com/v1/calendar/${year}/${month}?latitude=${city.lat}&longitude=${city.lng}&method=20&tune=3,3,-4,4,3,3,0,2,0`;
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
      const subuh = cleanTime(t.Fajr || '04:04');
      const terbit = cleanTime(t.Sunrise || '05:23');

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
          Dhuha: addMinutesToTime(terbit, 30),
          Dzuhur: cleanTime(t.Dhuhr || '11:47'),
          Ashar: cleanTime(t.Asr || '15:14'),
          Maghrib: cleanTime(t.Maghrib || '18:02'),
          Isya: cleanTime(t.Isha || '19:18'),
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
