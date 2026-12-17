import { SlidersHorizontal } from 'lucide-react';
import { CityOption, DailyScheduleResponse, PrayerKey } from '../types/ramadan';
import { getNextPrayerInfo } from '../utils/prayerApi';

interface PrayerScheduleSectionProps {
  now: Date;
  city: CityOption;
  schedule: DailyScheduleResponse | null;
  loading: boolean;
  reminderEnabled: boolean;
  onOpenSettings: () => void;
}

const PRAYER_LIST: { key: PrayerKey; label: string; note: string }[] = [
  { key: 'Imsak', label: 'Imsak', note: 'Batas sahur' },
  { key: 'Subuh', label: 'Subuh', note: 'Fajar shadiq' },
  { key: 'Terbit', label: 'Terbit', note: 'Syuruq' },
  { key: 'Dhuha', label: 'Dhuha', note: 'Awal dhuha' },
  { key: 'Dzuhur', label: 'Dzuhur', note: 'Tengah hari' },
  { key: 'Ashar', label: 'Ashar', note: 'Sore hari' },
  { key: 'Maghrib', label: 'Maghrib', note: 'Buka puasa' },
  { key: 'Isya', label: 'Isya', note: 'Malam & Tarawih' },
];

export function PrayerScheduleSection({
  now,
  city,
  schedule,
  loading,
  reminderEnabled,
  onOpenSettings,
}: PrayerScheduleSectionProps) {
  const nextPrayer = schedule ? getNextPrayerInfo(schedule.timings, now) : null;

  return (
    <section aria-label="Jadwal Sholat Hari Ini" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 sm:text-2xl">
            Jadwal Imsakiyah & Sholat Hari Ini
          </h2>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            {city.name} ({city.tzLabel}) · {schedule?.dateReadable || 'Memuat tanggal...'}
            {schedule?.source && (
              <span>
                {' · '}
                {schedule.source === 'kemenag'
                  ? 'Resmi Kemenag RI'
                  : schedule.source === 'aladhan'
                    ? 'Standar Kemenag RI'
                    : 'Hisab Kemenag RI'}
              </span>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-xs font-medium text-neutral-700 transition-colors hover:border-emerald-700 hover:text-emerald-800 dark:border-neutral-700 dark:bg-[#121B19] dark:text-neutral-200 dark:hover:border-emerald-500 whitespace-nowrap"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
          <span>{reminderEnabled ? 'Pengingat Adzan Aktif' : 'Atur Pengingat Adzan'}</span>
        </button>
      </div>

      {/* 8-Prayer Schedule Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {PRAYER_LIST.map((item) => {
          const timeVal = schedule?.timings[item.key] || '--:--';
          const isNext = nextPrayer && !nextPrayer.isTomorrow && nextPrayer.key === item.key;
          const isMaghribOrImsak = item.key === 'Imsak' || item.key === 'Maghrib';

          return (
            <div
              key={item.key}
              className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                isNext
                  ? 'border-emerald-700 bg-emerald-50/80 dark:border-emerald-500 dark:bg-emerald-950/50'
                  : 'border-neutral-200 bg-white dark:border-neutral-800 dark:bg-[#121B19]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`text-xs font-semibold ${
                    isNext
                      ? 'text-emerald-900 dark:text-emerald-300'
                      : isMaghribOrImsak
                        ? 'text-amber-800 dark:text-amber-400'
                        : 'text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  {item.label}
                </span>
                {isNext && (
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    Berikutnya
                  </span>
                )}
              </div>

              <div className="mt-3">
                {loading && !schedule ? (
                  <div className="h-7 w-16 animate-pulse rounded bg-neutral-200 dark:bg-neutral-800" />
                ) : (
                  <div className="font-mono-tabular text-xl font-semibold tracking-tight text-neutral-950 dark:text-neutral-50">
                    {timeVal}
                  </div>
                )}
                <div className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">{item.note}</div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
