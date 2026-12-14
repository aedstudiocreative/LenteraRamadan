export const HIJRI_MONTHS_ID = [
  'Muharram',
  'Safar',
  'Rabiul Awal',
  'Rabiul Akhir',
  'Jumadil Awal',
  'Jumadil Akhir',
  'Rajab',
  'Syaban',
  'Ramadhan',
  'Syawal',
  'Zulqaidah',
  'Zulhijjah',
];

export interface HijriDateParts {
  day: number;
  month: number; // 1..12
  monthName: string;
  year: number;
  formatted: string;
}

const hijriFormatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
});

export function getHijriDateParts(date: Date = new Date()): HijriDateParts {
  try {
    const parts = hijriFormatter.formatToParts(date);
    const day = parseInt(parts.find((p) => p.type === 'day')?.value || '1', 10);
    const month = parseInt(parts.find((p) => p.type === 'month')?.value || '1', 10);
    const yearStr = parts.find((p) => p.type === 'year')?.value || '1448';
    const year = parseInt(yearStr.replace(/\D/g, ''), 10) || 1448;
    const monthName = HIJRI_MONTHS_ID[month - 1] || 'Ramadhan';
    return {
      day,
      month,
      monthName,
      year,
      formatted: `${day} ${monthName} ${year} H`,
    };
  } catch {
    return {
      day: 1,
      month: 9,
      monthName: 'Ramadhan',
      year: 1448,
      formatted: '1 Ramadhan 1448 H',
    };
  }
}

export function formatMasehiDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

/**
 * Finds the exact Gregorian Date for the upcoming Hijri target (e.g., month=10, day=1 for 1 Syawal / Idul Fitri,
 * or month=9, day=1 for 1 Ramadhan) starting from `fromDate`.
 */
export function findNextHijriTargetDate(
  targetMonth: number,
  targetDay: number,
  fromDate: Date = new Date()
): { targetDate: Date; hijriYear: number } {
  const startOfDay = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const currentHijri = getHijriDateParts(startOfDay);

  // If today IS 1 Syawal, return today's start or next year if passed
  if (currentHijri.month === targetMonth && currentHijri.day === targetDay) {
    return { targetDate: startOfDay, hijriYear: currentHijri.year };
  }

  // Scan forward day by day up to 380 days (guaranteed to hit every Hijri month/day once per lunar year)
  for (let offset = 1; offset <= 380; offset++) {
    const candidate = new Date(startOfDay.getTime() + offset * 86400000);
    const parts = getHijriDateParts(candidate);
    if (parts.month === targetMonth && parts.day === targetDay) {
      return { targetDate: candidate, hijriYear: parts.year };
    }
  }

  // Safe fallback ~100 days ahead
  return {
    targetDate: new Date(startOfDay.getTime() + 90 * 86400000),
    hijriYear: currentHijri.year,
  };
}

export interface EidCountdownData {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isEidToday: boolean;
  isRamadanNow: boolean;
  ramadanDay: number | null;
  hijriYear: number;
  targetMasehiFormatted: string;
  daysToRamadan: number | null;
}

export function getEidCountdownData(now: Date = new Date()): EidCountdownData {
  const currentHijri = getHijriDateParts(now);
  const isEidToday = currentHijri.month === 10 && currentHijri.day === 1;
  const isRamadanNow = currentHijri.month === 9;
  const ramadanDay = isRamadanNow ? currentHijri.day : null;

  const { targetDate, hijriYear } = findNextHijriTargetDate(10, 1, now);
  const diffMs = Math.max(0, targetDate.getTime() - now.getTime());

  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diffMs / (1000 * 60)) % 60);
  const seconds = Math.floor((diffMs / 1000) % 60);

  let daysToRamadan: number | null = null;
  if (!isRamadanNow && !isEidToday) {
    const nextRamadan = findNextHijriTargetDate(9, 1, now);
    daysToRamadan = Math.max(0, Math.ceil((nextRamadan.targetDate.getTime() - now.getTime()) / 86400000));
  }

  const targetMasehiFormatted = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(targetDate);

  return {
    days,
    hours,
    minutes,
    seconds,
    isEidToday,
    isRamadanNow,
    ramadanDay,
    hijriYear,
    targetMasehiFormatted,
    daysToRamadan,
  };
}
