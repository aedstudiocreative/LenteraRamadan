import { BookOpen, CalendarDays, Compass, HeartHandshake, Menu, Navigation } from 'lucide-react';
import { ActiveTab } from '../types/ramadan';

interface HeaderProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onOpenMenu: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'beranda', label: 'Beranda' },
  { id: 'imsakiyah', label: 'Imsakiyah' },
  { id: 'kiblat', label: 'Kiblat' },
  { id: 'quran', label: 'Al-Qur’an' },
  { id: 'doa', label: 'Doa' },
];

export function LenteraLogo({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Lantern finial & arch */}
      <path
        d="M20 3.5V6.5M16.5 7.5C16.5 6.4 18.067 5.5 20 5.5C21.933 5.5 23.5 6.4 23.5 7.5"
        stroke="#D97706"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Lantern body */}
      <path
        d="M13 13.5C13 10.5 16.2 8.5 20 8.5C23.8 8.5 27 10.5 27 13.5L29 26.5C29 28.157 27.657 29.5 26 29.5H14C12.343 29.5 11 28.157 11 26.5L13 13.5Z"
        className="fill-emerald-800/10 stroke-emerald-800 dark:fill-emerald-400/15 dark:stroke-emerald-400"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Inner crescent & light */}
      <path
        d="M21.4 14.5C18.8 14.9 16.9 17.2 16.9 19.9C16.9 22.9 19.3 25.3 22.3 25.3C23.5 25.3 24.6 24.9 25.5 24.2C24.7 24.4 23.8 24.4 23 24.2C20.5 23.6 18.8 21.1 19.3 18.5C19.6 16.8 20.4 15.5 21.4 14.5Z"
        fill="#D97706"
        className="dark:fill-amber-400"
      />
      {/* Base */}
      <path
        d="M14.5 33H25.5"
        className="stroke-emerald-800 dark:stroke-emerald-400"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Header({ activeTab, onTabChange, onOpenMenu }: HeaderProps) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-[#F8F9F7]/90 backdrop-blur-md dark:border-neutral-800/80 dark:bg-[#0B1110]/90">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Custom Ramadan Logo + Ramadan Calligraphic Wordmark */}
          <button
            type="button"
            onClick={() => onTabChange('beranda')}
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-md"
          >
            <LenteraLogo className="h-7 w-7 shrink-0" />
            <span className="font-ramadan text-2xl leading-none text-emerald-900 dark:text-emerald-300">
              Lentera <span className="text-amber-600 dark:text-amber-400">Ramadan</span>
            </span>
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav aria-label="Navigasi Utama" className="hidden md:flex items-center gap-6">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-sm ${
                    isActive
                      ? 'text-emerald-800 dark:text-emerald-400'
                      : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-100'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-emerald-700 dark:bg-emerald-400" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 3-line Menu Icon Button for all settings & app info */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenMenu}
              aria-label="Buka menu pengaturan dan info aplikasi"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-neutral-300 bg-white p-2 text-neutral-800 transition-colors hover:border-emerald-700 hover:text-emerald-800 dark:border-neutral-700 dark:bg-[#121B19] dark:text-neutral-200 dark:hover:border-emerald-500 dark:hover:text-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi Seluler"
        className="fixed inset-x-0 bottom-0 z-40 grid h-14 grid-cols-5 border-t border-neutral-200 bg-[#F8F9F7]/95 backdrop-blur-md md:hidden dark:border-neutral-800 dark:bg-[#0B1110]/95 no-print"
      >
        <button
          type="button"
          onClick={() => onTabChange('beranda')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium whitespace-nowrap ${
            activeTab === 'beranda'
              ? 'text-emerald-800 dark:text-emerald-400'
              : 'text-neutral-500 dark:text-neutral-400'
          }`}
        >
          <Compass className="h-4 w-4" />
          <span>Beranda</span>
        </button>
        <button
          type="button"
          onClick={() => onTabChange('imsakiyah')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium whitespace-nowrap ${
            activeTab === 'imsakiyah'
              ? 'text-emerald-800 dark:text-emerald-400'
              : 'text-neutral-500 dark:text-neutral-400'
          }`}
        >
          <CalendarDays className="h-4 w-4" />
          <span>Imsakiyah</span>
        </button>
        <button
          type="button"
          onClick={() => onTabChange('kiblat')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium whitespace-nowrap ${
            activeTab === 'kiblat'
              ? 'text-emerald-800 dark:text-emerald-400'
              : 'text-neutral-500 dark:text-neutral-400'
          }`}
        >
          <Navigation className="h-4 w-4" />
          <span>Kiblat</span>
        </button>
        <button
          type="button"
          onClick={() => onTabChange('quran')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium whitespace-nowrap ${
            activeTab === 'quran'
              ? 'text-emerald-800 dark:text-emerald-400'
              : 'text-neutral-500 dark:text-neutral-400'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          <span>Al-Qur’an</span>
        </button>
        <button
          type="button"
          onClick={() => onTabChange('doa')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium whitespace-nowrap ${
            activeTab === 'doa'
              ? 'text-emerald-800 dark:text-emerald-400'
              : 'text-neutral-500 dark:text-neutral-400'
          }`}
        >
          <HeartHandshake className="h-4 w-4" />
          <span>Doa</span>
        </button>
      </nav>
    </>
  );
}
