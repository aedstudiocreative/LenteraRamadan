export type ThemeMode = 'auto' | 'light' | 'dark';

export type ActiveTab = 'beranda' | 'imsakiyah' | 'kiblat' | 'quran' | 'doa';

export type PrayerKey = 'Imsak' | 'Subuh' | 'Terbit' | 'Dhuha' | 'Dzuhur' | 'Ashar' | 'Maghrib' | 'Isya';

export interface PrayerTimings {
  Imsak: string;
  Subuh: string;
  Terbit: string;
  Dhuha: string;
  Dzuhur: string;
  Ashar: string;
  Maghrib: string;
  Isya: string;
}

export interface DailyScheduleResponse {
  dateReadable: string;
  dateISO: string;
  hijriFormatted: string;
  timings: PrayerTimings;
  source: 'kemenag' | 'aladhan' | 'fallback';
}

export interface MonthlyImsakiyahRow {
  day: number;
  dateReadable: string;
  dateISO: string;
  hijriDate: string;
  timings: PrayerTimings;
}

export interface CityOption {
  id: string;
  name: string;
  province: string;
  lat: number;
  lng: number;
  tzLabel: 'WIB' | 'WITA' | 'WIT';
  tzOffsetHours: number;
  kemenagId?: string;
}

export type ReminderPrayers = Record<'Imsak' | 'Subuh' | 'Dzuhur' | 'Ashar' | 'Maghrib' | 'Isya', boolean>;

export interface ReminderSettings {
  enabled: boolean;
  soundEnabled: boolean;
  browserNotification: boolean;
  muadzinId?: string;
  prayers: ReminderPrayers;
}

export interface SurahSummary {
  nomor: number;
  nama: string;
  namaLatin: string;
  jumlahAyat: number;
  tempatTurun: 'Mekah' | 'Madinah' | string;
  arti: string;
  deskripsi: string;
  audioFull: Record<string, string>;
}

export interface AyatItem {
  nomorAyat: number;
  teksArab: string;
  teksLatin: string;
  teksIndonesia: string;
  audio: Record<string, string>;
}

export interface SurahDetail extends SurahSummary {
  ayat: AyatItem[];
}

export interface QuranBookmark {
  surahNomor: number;
  surahNama: string;
  ayatNomor: number;
  savedAt: string;
}

export type DoaCategory = 'ramadhan' | 'harian' | 'dzikir' | 'alquran' | 'asmaul-husna';

export interface DoaItem {
  id: string;
  title: string;
  category: DoaCategory;
  group?: string;
  arabic: string;
  latin: string;
  translation: string;
  source: string;
}
