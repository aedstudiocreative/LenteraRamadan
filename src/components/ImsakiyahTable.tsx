import { ChevronLeft, ChevronRight, Download, Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CityOption, MonthlyImsakiyahRow } from '../types/ramadan';
import { findNextHijriTargetDate } from '../utils/hijri';
import { fetchMonthlyImsakiyah } from '../utils/prayerApi';

interface ImsakiyahTableProps {
  city: CityOption;
  todayISO: string;
}

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function ImsakiyahTable({ city, todayISO }: ImsakiyahTableProps) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1); // 1..12
  const [rows, setRows] = useState<MonthlyImsakiyahRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchMonthlyImsakiyah(city, year, month)
      .then((data) => {
        if (!cancelled) {
          setRows(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [city, year, month]);

  const handlePrevMonth = () => {
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const handleJumpRamadan = () => {
    const nextRamadan = findNextHijriTargetDate(9, 1, new Date());
    setYear(nextRamadan.targetDate.getFullYear());
    setMonth(nextRamadan.targetDate.getMonth() + 1);
  };

  const handleDownloadCSV = () => {
    if (rows.length === 0) return;
    const header = ['Tanggal', 'Hijriah', 'Imsak', 'Subuh', 'Terbit', 'Dhuha', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya'];
    const lines = rows.map((r) =>
      [
        `"${r.dateReadable}"`,
        `"${r.hijriDate}"`,
        r.timings.Imsak,
        r.timings.Subuh,
        r.timings.Terbit,
        r.timings.Dhuha,
        r.timings.Dzuhur,
        r.timings.Ashar,
        r.timings.Maghrib,
        r.timings.Isya,
      ].join(',')
    );
    const csv = [header.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `imsakiyah-${city.id}-${year}-${String(month).padStart(2, '0')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            Jadwal Imsakiyah Bulanan
          </h1>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            {city.name} ({city.tzLabel}) · {MONTH_NAMES_ID[month - 1]} {year} · Metode Kemenag RI
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <div className="inline-flex items-center rounded-xl border border-neutral-200 bg-white p-1 dark:border-neutral-800 dark:bg-[#121B19]">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Bulan sebelumnya"
              className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-3 text-xs font-semibold text-neutral-900 dark:text-neutral-100 whitespace-nowrap">
              {MONTH_NAMES_ID[month - 1]} {year}
            </span>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Bulan berikutnya"
              className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleJumpRamadan}
            className="inline-flex min-h-[44px] items-center rounded-xl border border-emerald-700/30 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-200 whitespace-nowrap"
          >
            Bulan Ramadhan
          </button>

          <button
            type="button"
            onClick={handleDownloadCSV}
            disabled={rows.length === 0}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-xs font-medium text-neutral-700 transition-colors hover:border-emerald-700 hover:text-emerald-800 dark:border-neutral-700 dark:bg-[#121B19] dark:text-neutral-200 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Unduh CSV</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="hidden sm:inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-xs font-medium text-neutral-700 transition-colors hover:border-emerald-700 hover:text-emerald-800 dark:border-neutral-700 dark:bg-[#121B19] dark:text-neutral-200 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Cetak</span>
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-[#121B19]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50/80 text-xs font-semibold text-neutral-600 dark:border-neutral-800 dark:bg-[#0B1110]/70 dark:text-neutral-400">
                <th className="px-4 py-3.5">Tanggal</th>
                <th className="px-4 py-3.5">Hijriah</th>
                <th className="px-3 py-3.5 text-right text-amber-800 dark:text-amber-400">Imsak</th>
                <th className="px-3 py-3.5 text-right">Subuh</th>
                <th className="px-3 py-3.5 text-right">Terbit</th>
                <th className="px-3 py-3.5 text-right">Dhuha</th>
                <th className="px-3 py-3.5 text-right">Dzuhur</th>
                <th className="px-3 py-3.5 text-right">Ashar</th>
                <th className="px-3 py-3.5 text-right text-emerald-800 dark:text-emerald-400">Maghrib</th>
                <th className="px-4 py-3.5 text-right">Isya</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
              {loading ? (
                Array.from({ length: 10 }).map((_, idx) => (
                  <tr key={idx}>
                    <td colSpan={10} className="px-4 py-3">
                      <div className="h-5 w-full animate-pulse rounded bg-neutral-100 dark:bg-neutral-800/60" />
                    </td>
                  </tr>
                ))
              ) : (
                rows.map((row) => {
                  const isToday = row.dateISO === todayISO;
                  return (
                    <tr
                      key={row.dateISO}
                      className={`transition-colors ${
                        isToday
                          ? 'bg-emerald-50/90 font-medium dark:bg-emerald-950/50'
                          : 'hover:bg-neutral-50/80 dark:hover:bg-neutral-900/30'
                      }`}
                    >
                      <td className="px-4 py-3 text-neutral-900 dark:text-neutral-100 whitespace-nowrap">
                        {row.dateReadable}
                        {isToday && (
                          <span className="ml-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            · Hari ini
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-neutral-600 dark:text-neutral-400 whitespace-nowrap">
                        {row.hijriDate}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-tabular font-semibold text-amber-800 dark:text-amber-400">
                        {row.timings.Imsak}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-tabular text-neutral-800 dark:text-neutral-200">
                        {row.timings.Subuh}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-tabular text-neutral-600 dark:text-neutral-400">
                        {row.timings.Terbit}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-tabular text-neutral-600 dark:text-neutral-400">
                        {row.timings.Dhuha}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-tabular text-neutral-800 dark:text-neutral-200">
                        {row.timings.Dzuhur}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-tabular text-neutral-800 dark:text-neutral-200">
                        {row.timings.Ashar}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-tabular font-semibold text-emerald-800 dark:text-emerald-400">
                        {row.timings.Maghrib}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-tabular text-neutral-800 dark:text-neutral-200">
                        {row.timings.Isya}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
