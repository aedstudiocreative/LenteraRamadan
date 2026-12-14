import { Moon, Sun, Sunrise } from 'lucide-react';
import { ThemeMode } from '../types/ramadan';

interface ThemeControlProps {
  mode: ThemeMode;
  resolvedDark: boolean;
  onChange: (mode: ThemeMode) => void;
}

export function ThemeControl({ mode, resolvedDark, onChange }: ThemeControlProps) {
  const statusDescription =
    mode === 'auto'
      ? resolvedDark
        ? 'Otomatis · Malam (Maghrib–Subuh)'
        : 'Otomatis · Siang (Subuh–Maghrib)'
      : mode === 'dark'
        ? 'Mode Gelap Aktif'
        : 'Mode Terang Aktif';

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="text-xs text-neutral-600 dark:text-neutral-400">{statusDescription}</span>

      <div
        role="group"
        aria-label="Pengaturan Tema"
        className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-neutral-100/80 p-1 dark:border-neutral-800 dark:bg-[#121B19]"
      >
        <button
          type="button"
          onClick={() => onChange('auto')}
          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            mode === 'auto'
              ? 'bg-white text-emerald-800 shadow-xs dark:bg-[#1C2A26] dark:text-emerald-300'
              : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200'
          }`}
        >
          <Sunrise className="h-3.5 w-3.5" />
          <span>Otomatis</span>
        </button>
        <button
          type="button"
          onClick={() => onChange('light')}
          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            mode === 'light'
              ? 'bg-white text-emerald-800 shadow-xs dark:bg-[#1C2A26] dark:text-emerald-300'
              : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200'
          }`}
        >
          <Sun className="h-3.5 w-3.5" />
          <span>Terang</span>
        </button>
        <button
          type="button"
          onClick={() => onChange('dark')}
          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            mode === 'dark'
              ? 'bg-white text-emerald-800 shadow-xs dark:bg-[#1C2A26] dark:text-emerald-300'
              : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200'
          }`}
        >
          <Moon className="h-3.5 w-3.5" />
          <span>Gelap</span>
        </button>
      </div>
    </div>
  );
}
