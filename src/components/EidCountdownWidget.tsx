import { useEffect, useState } from 'react';
import { MoonStar, RefreshCw } from 'lucide-react';
import { CityOption, DailyScheduleResponse } from '../types/ramadan';
import { EidCountdownData, formatMasehiDate } from '../utils/hijri';
import { formatCountdownHMS, getNextPrayerInfo } from '../utils/prayerApi';
import { fetchAllMutiara, MutiaraItem, STARTER_MUTIARA } from '../data/mutiaraIslami';

interface EidCountdownWidgetProps {
  now: Date;
  city: CityOption;
  eidData: EidCountdownData;
  schedule: DailyScheduleResponse | null;
  reminderEnabled: boolean;
  onJumpToImsakiyah: () => void;
  onOpenSettings: () => void;
}

export function EidCountdownWidget({
  now,
  city,
  eidData,
  schedule,
  reminderEnabled,
  onJumpToImsakiyah,
  onOpenSettings,
}: EidCountdownWidgetProps) {
  const [quotes, setQuotes] = useState<MutiaraItem[]>(STARTER_MUTIARA);
  const [quoteIdx, setQuoteIdx] = useState<number>(() =>
    Math.floor(Math.random() * STARTER_MUTIARA.length)
  );
  const [fading, setFading] = useState(false);

  useEffect(() => {
    let active = true;
    fetchAllMutiara().then((all) => {
      if (!active || all.length === 0) return;
      setQuotes(all);
      setQuoteIdx(Math.floor(Math.random() * all.length));
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (quotes.length <= 1) return;
    let fadeTimeout: number | undefined;
    const interval = window.setInterval(() => {
      setFading(true);
      fadeTimeout = window.setTimeout(() => {
        setQuoteIdx((prev) => {
          if (quotes.length <= 1) return 0;
          let next = Math.floor(Math.random() * quotes.length);
          if (next === prev) next = (prev + 1) % quotes.length;
          return next;
        });
        setFading(false);
      }, 220);
    }, 10000);

    return () => {
      window.clearInterval(interval);
      if (fadeTimeout) window.clearTimeout(fadeTimeout);
    };
  }, [quotes]);

  const handleNextQuote = () => {
    if (quotes.length <= 1) return;
    setFading(true);
    window.setTimeout(() => {
      setQuoteIdx((prev) => {
        let next = Math.floor(Math.random() * quotes.length);
        if (next === prev) next = (prev + 1) % quotes.length;
        return next;
      });
      setFading(false);
    }, 150);
  };

  const currentQuote = quotes[quoteIdx % quotes.length] || STARTER_MUTIARA[0];
  const nextPrayer = schedule ? getNextPrayerInfo(schedule.timings, now) : null;
  const currentTimeStr = now.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const masehiToday = formatMasehiDate(now);
  const hijriToday = schedule?.hijriFormatted || '';

  return (
    <section
      aria-label="Hitung Mundur Idul Fitri dan Waktu Sholat Berikutnya"
      className="grid gap-5 lg:grid-cols-12 lg:items-stretch"
    >
      {/* Left Focal Card: Plain/Polos Eid al-Fitr Countdown Widget matching overall page */}
      <div className="flex flex-col justify-between gap-6 rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8 lg:col-span-7 dark:border-neutral-800 dark:bg-[#121B19]">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
            <span>{masehiToday}</span>
            {hijriToday && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-emerald-800 dark:text-emerald-400">{hijriToday}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>
              {city.name} ({city.tzLabel})
            </span>
          </div>

          {eidData.isEidToday ? (
            <>
              <h1 className="font-ramadan text-3xl font-bold tracking-tight text-neutral-950 sm:text-4xl text-balance dark:text-neutral-50">
                Selamat Hari Raya Idul Fitri {eidData.hijriYear} H
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                Taqabbalallahu minna wa minkum. Semoga ibadah Ramadhan kita diterima dan membawa keberkahan sepanjang tahun.
              </p>
            </>
          ) : (
            <>
              <h1 className="font-ramadan text-3xl font-bold tracking-tight text-neutral-950 sm:text-4xl text-balance dark:text-neutral-50">
                Menuju Hari Kemenangan Idul Fitri {eidData.hijriYear} H
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                {eidData.isRamadanNow && eidData.ramadanDay
                  ? `Ramadhan hari ke-${eidData.ramadanDay} dari 30 hari · Perkiraan 1 Syawal jatuh pada ${eidData.targetMasehiFormatted}.`
                  : `Perkiraan 1 Syawal ${eidData.hijriYear} H jatuh pada ${eidData.targetMasehiFormatted}${
                      eidData.daysToRamadan !== null
                        ? ` · ${eidData.daysToRamadan} hari lagi menuju 1 Ramadhan.`
                        : '.'
                    }`}
              </p>
            </>
          )}

          {/* Auto-rotating Islamic Pearls of Wisdom */}
          <div className="border-t border-neutral-100 pt-3.5 dark:border-neutral-800/80">
            <div
              className={`flex items-start justify-between gap-3 transition-opacity duration-200 ${
                fading ? 'opacity-0' : 'opacity-100'
              }`}
              aria-live="polite"
            >
              <div className="space-y-1">
                <p className="text-sm italic leading-relaxed text-neutral-700 dark:text-neutral-300">
                  &ldquo;{currentQuote.t}&rdquo;
                </p>
                <p className="text-xs font-medium text-emerald-800 dark:text-emerald-400">
                  — {currentQuote.s}
                </p>
              </div>
              <button
                type="button"
                onClick={handleNextQuote}
                aria-label="Ganti kata mutiara Islami"
                title="Ganti kata mutiara Islami"
                className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-emerald-800 dark:text-neutral-500 dark:hover:bg-neutral-800 dark:hover:text-emerald-400"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {!eidData.isEidToday && (
          <div className="space-y-4">
            {eidData.isRamadanNow && eidData.ramadanDay && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-neutral-600 dark:text-neutral-400">
                  <span>Progres Ramadhan</span>
                  <span className="font-mono-tabular font-medium text-neutral-900 dark:text-neutral-200">
                    Hari {eidData.ramadanDay} / 30
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                  <div
                    className="h-full rounded-full bg-amber-600 transition-all duration-500 dark:bg-amber-400"
                    style={{ width: `${Math.min(100, Math.round((eidData.ramadanDay / 30) * 100))}%` }}
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
              {[
                { label: 'Hari', value: String(eidData.days).padStart(2, '0') },
                { label: 'Jam', value: String(eidData.hours).padStart(2, '0') },
                { label: 'Menit', value: String(eidData.minutes).padStart(2, '0') },
                { label: 'Detik', value: String(eidData.seconds).padStart(2, '0') },
              ].map((unit) => (
                <div
                  key={unit.label}
                  className="rounded-xl border border-neutral-200/80 bg-neutral-50 px-3 py-3.5 text-center dark:border-neutral-800 dark:bg-[#0B1110]"
                >
                  <div className="font-mono-tabular text-2xl font-semibold tracking-tight text-emerald-800 sm:text-3xl dark:text-emerald-400">
                    {unit.value}
                  </div>
                  <div className="mt-0.5 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                    {unit.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right Card: Live Prayer / Imsak / Buka Countdown */}
      <div className="flex flex-col justify-between gap-6 rounded-2xl border border-neutral-200 bg-white p-6 sm:p-7 lg:col-span-5 dark:border-neutral-800 dark:bg-[#121B19]">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-neutral-100 pb-4 dark:border-neutral-800">
            <div>
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                Waktu Lokal · {city.name}
              </p>
              <div className="mt-1 font-mono-tabular text-2xl font-semibold tracking-tight text-neutral-950 dark:text-neutral-50">
                {currentTimeStr}{' '}
                <span className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                  {city.tzLabel}
                </span>
              </div>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <MoonStar className="h-5 w-5" />
            </div>
          </div>

          {nextPrayer ? (
            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-emerald-800 dark:text-emerald-400">
                  {nextPrayer.isTomorrow ? 'Menuju Besok' : 'Jadwal Berikutnya'}
                </span>
                <span className="text-xs text-neutral-500 dark:text-neutral-400">
                  {schedule?.source === 'kemenag'
                    ? 'Resmi Kemenag RI'
                    : schedule?.source === 'aladhan'
                      ? 'Standar Kemenag RI'
                      : 'Hisab Kemenag RI'}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-display text-2xl font-bold text-neutral-900 dark:text-neutral-100">
                  {nextPrayer.label}
                </h2>
                <span className="font-mono-tabular text-2xl font-semibold text-emerald-800 dark:text-emerald-400">
                  {nextPrayer.time}
                </span>
              </div>

              <div className="rounded-xl bg-neutral-50 px-4 py-3.5 dark:bg-[#0B1110]">
                <div className="flex items-center justify-between text-xs text-neutral-600 dark:text-neutral-400">
                  <span>Sisa waktu menuju {nextPrayer.key}</span>
                  <span className="font-mono-tabular text-base font-semibold text-neutral-950 dark:text-neutral-100">
                    -{formatCountdownHMS(nextPrayer.remainingSeconds)}
                  </span>
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                  <div
                    className="h-full rounded-full bg-emerald-700 transition-all duration-500 dark:bg-emerald-500"
                    style={{ width: `${nextPrayer.progressPercent}%` }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3 py-4">
              <div className="h-6 w-36 animate-pulse rounded bg-neutral-200 dark:bg-neutral-800" />
              <div className="h-14 w-full animate-pulse rounded-xl bg-neutral-100 dark:bg-neutral-800/60" />
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={onJumpToImsakiyah}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-800 transition-colors hover:border-emerald-700 hover:text-emerald-800 dark:border-neutral-700 dark:bg-[#0B1110] dark:text-neutral-200 dark:hover:border-emerald-500 dark:hover:text-emerald-300 whitespace-nowrap"
          >
            Jadwal Imsakiyah
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className={`inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              reminderEnabled
                ? 'bg-emerald-800 text-white hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500'
                : 'bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-white'
            }`}
          >
            {reminderEnabled ? 'Pengingat Aktif' : 'Atur Pengingat'}
          </button>
        </div>
      </div>
    </section>
  );
}
