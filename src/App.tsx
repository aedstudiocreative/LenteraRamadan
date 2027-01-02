import { Capacitor } from '@capacitor/core';
import { ArrowRight, Bell, BookOpen, Download, HeartHandshake, Navigation, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CityModal } from './components/CityModal';
import { DoaSection } from './components/DoaSection';
import { EidCountdownWidget } from './components/EidCountdownWidget';
import { Header } from './components/Header';
import { ImsakiyahTable } from './components/ImsakiyahTable';
import { PrayerScheduleSection } from './components/PrayerScheduleSection';
import { QiblaSection } from './components/QiblaSection';
import { QuranSection } from './components/QuranSection';
import { SettingsDrawer } from './components/SettingsDrawer';
import { DEFAULT_CITY } from './data/cities';
import { DOA_COLLECTION } from './data/doas';
import {
  ActiveTab,
  CityOption,
  DailyScheduleResponse,
  ReminderPrayers,
  ReminderSettings,
  ThemeMode,
} from './types/ramadan';
import {
  AppVersionInfo,
  AvailableUpdateInfo,
  checkForAppUpdate,
  dismissUpdateTag,
  formatBytes,
  getCurrentAppVersion,
  openUpdateDownload,
} from './utils/appUpdater';
import { getEidCountdownData } from './utils/hijri';
import {
  BackgroundSyncResult,
  exitNativeApp,
  stopNativeAdzanPlayback,
  syncBackgroundPrayerNotifications,
  triggerBackgroundTestNotification,
} from './utils/notifications';
import { fetchDailyPrayerSchedule, timeToMinutes } from './utils/prayerApi';
import { calculateQibla } from './utils/qibla';
import { DEFAULT_MUADZIN_ID, playAdzanSound, stopAdzanSound } from './utils/sound';

const CITY_STORAGE_KEY = 'lentera_selected_city_v2';
const THEME_STORAGE_KEY = 'ramadan_theme_mode';
const REMINDER_STORAGE_KEY = 'lentera_reminder_settings_v1';

const DEFAULT_REMINDERS: ReminderSettings = {
  enabled: true,
  soundEnabled: true,
  browserNotification: true,
  muadzinId: DEFAULT_MUADZIN_ID,
  prayers: {
    Imsak: true,
    Subuh: true,
    Dzuhur: true,
    Ashar: true,
    Maghrib: true,
    Isya: true,
  },
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('beranda');
  const [now, setNow] = useState<Date>(() => new Date());
  const [isCityModalOpen, setIsCityModalOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isExitConfirmOpen, setIsExitConfirmOpen] = useState(false);
  const [appVersion, setAppVersion] = useState<AppVersionInfo>({
    versionName: '1.0.0',
    versionCode: 0,
    repo: '',
  });
  const [availableUpdate, setAvailableUpdate] = useState<AvailableUpdateInfo | null>(null);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateFeedback, setUpdateFeedback] = useState<string | null>(null);

  const [selectedCity, setSelectedCity] = useState<CityOption>(() => {
    try {
      const saved = localStorage.getItem(CITY_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CityOption) : DEFAULT_CITY;
    } catch {
      return DEFAULT_CITY;
    }
  });

  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode | null;
      return saved === 'light' || saved === 'dark' || saved === 'auto' ? saved : 'auto';
    } catch {
      return 'auto';
    }
  });

  const [reminderSettings, setReminderSettings] = useState<ReminderSettings>(() => {
    try {
      const saved = localStorage.getItem(REMINDER_STORAGE_KEY);
      return saved ? { ...DEFAULT_REMINDERS, ...(JSON.parse(saved) as ReminderSettings) } : DEFAULT_REMINDERS;
    } catch {
      return DEFAULT_REMINDERS;
    }
  });

  const [schedule, setSchedule] = useState<DailyScheduleResponse | null>(null);
  const [loadingSchedule, setLoadingSchedule] = useState(true);
  const [toastAlert, setToastAlert] = useState<{ title: string; subtitle: string } | null>(null);
  const [isAdzanPlaying, setIsAdzanPlaying] = useState(false);
  const [backgroundStatus, setBackgroundStatus] = useState<BackgroundSyncResult>({
    mode: 'sw-active',
    scheduledCount: 0,
  });

  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  const lastTriggeredRef = useRef<string>('');
  const activeMuadzinId = reminderSettings.muadzinId || DEFAULT_MUADZIN_ID;

  // Live 1-second clock
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const runUpdateCheck = useCallback(async (force: boolean) => {
    setCheckingUpdate(true);
    if (force) setUpdateFeedback(null);
    const result = await checkForAppUpdate({ force });
    setAppVersion(result.currentVersion);
    setCheckingUpdate(false);

    if (result.status === 'available') {
      setAvailableUpdate(result.update);
      setIsUpdateModalOpen(true);
      setUpdateFeedback(`Pembaruan v${result.update.latestVersion} tersedia di GitHub Releases.`);
    } else if (force) {
      if (result.status === 'up-to-date') {
        setAvailableUpdate(null);
        setUpdateFeedback(`Aplikasi sudah menggunakan versi terbaru (v${result.currentVersion.versionName}).`);
      } else if (result.status === 'unconfigured') {
        setUpdateFeedback('Repositori GitHub belum terhubung pada build ini.');
      } else if (result.status === 'error') {
        setUpdateFeedback(result.message);
      }
    }
  }, []);

  // Load installed app version & check GitHub Releases automatically after initial render
  useEffect(() => {
    let active = true;
    getCurrentAppVersion().then((info) => {
      if (active) setAppVersion(info);
    });
    const timer = window.setTimeout(() => {
      if (active) runUpdateCheck(false);
    }, 2500);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [runUpdateCheck]);

  // Android APK Back button handler (closes open drawer/modal, returns to Beranda, then confirms exit)
  useEffect(() => {
    const win = window as unknown as { __lenteraHandleBack?: () => boolean };
    win.__lenteraHandleBack = () => {
      if (isUpdateModalOpen) {
        setIsUpdateModalOpen(false);
        return true;
      }
      if (isExitConfirmOpen) {
        setIsExitConfirmOpen(false);
        return true;
      }
      if (isMenuOpen) {
        setIsMenuOpen(false);
        return true;
      }
      if (isCityModalOpen) {
        setIsCityModalOpen(false);
        return true;
      }
      if (activeTab !== 'beranda') {
        setActiveTab('beranda');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return true;
      }
      setIsExitConfirmOpen(true);
      return true;
    };
    return () => {
      delete win.__lenteraHandleBack;
    };
  }, [isUpdateModalOpen, isExitConfirmOpen, isMenuOpen, isCityModalOpen, activeTab]);

  // Listen to Service Worker TRIGGER_ADZAN, URL ?adzan=1, and Capacitor Native notification events
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('adzan') === '1') {
      const prayer = params.get('prayer') || 'Sholat';
      const muadzinParam = params.get('muadzin') || activeMuadzinId;
      setIsAdzanPlaying(true);
      playAdzanSound(muadzinParam, () => setIsAdzanPlaying(false));
      setToastAlert({
        title: `Waktu ${prayer} Telah Tiba`,
        subtitle: `Suara adzan diputar · ${selectedCity.name}`,
      });
      window.history.replaceState({}, '', window.location.pathname);
    }

    let cleanupSw = () => {};
    if ('serviceWorker' in navigator) {
      const onMessage = (event: MessageEvent) => {
        if (event.data?.type === 'TRIGGER_ADZAN') {
          const prayer = event.data.prayer || 'Sholat';
          setIsAdzanPlaying(true);
          playAdzanSound(event.data.muadzinId || activeMuadzinId, () => setIsAdzanPlaying(false));
          setToastAlert({
            title: `Waktu ${prayer} Telah Tiba`,
            subtitle: `Pengingat latar belakang · ${selectedCity.name}`,
          });
        } else if (event.data?.type === 'STOP_ADZAN') {
          stopAdzanSound();
          setIsAdzanPlaying(false);
        }
      };
      navigator.serviceWorker.addEventListener('message', onMessage);
      cleanupSw = () => navigator.serviceWorker.removeEventListener('message', onMessage);
    }

    return () => {
      cleanupSw();
    };
  }, [selectedCity.name, activeMuadzinId]);

  const todayISO = useMemo(() => {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, [now]);

  // Fetch daily prayer schedule
  useEffect(() => {
    let cancelled = false;
    setLoadingSchedule(true);
    fetchDailyPrayerSchedule(selectedCity, new Date())
      .then((res) => {
        if (!cancelled) {
          setSchedule(res);
          setLoadingSchedule(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadingSchedule(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCity, todayISO]);

  // Sync background notifications (Capacitor Native APK & Service Worker)
  useEffect(() => {
    syncBackgroundPrayerNotifications(selectedCity, schedule, reminderSettings).then((res) => {
      setBackgroundStatus(res);
    });
  }, [selectedCity, schedule, reminderSettings, notificationPermission]);

  // Automatic Dark Mode calculation (Maghrib -> Subuh or manual override)
  const resolvedDark = useMemo(() => {
    if (themeMode === 'dark') return true;
    if (themeMode === 'light') return false;

    const currentMins = now.getHours() * 60 + now.getMinutes();
    if (schedule?.timings) {
      const subuhMins = timeToMinutes(schedule.timings.Subuh);
      const maghribMins = timeToMinutes(schedule.timings.Maghrib);
      return currentMins >= maghribMins || currentMins < subuhMins;
    }
    return now.getHours() >= 18 || now.getHours() < 5;
  }, [themeMode, now, schedule]);

  // Apply .dark class to <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedDark);
  }, [resolvedDark]);

  // Live Foreground Prayer Reminder Trigger
  useEffect(() => {
    if (!reminderSettings.enabled || !schedule?.timings) return;
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const currentHHMM = `${hh}:${mm}`;

    const keys: (keyof ReminderPrayers)[] = ['Imsak', 'Subuh', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya'];
    for (const key of keys) {
      if (!reminderSettings.prayers[key]) continue;
      if (schedule.timings[key] === currentHHMM) {
        const triggerId = `${todayISO}_${key}_${currentHHMM}`;
        if (lastTriggeredRef.current !== triggerId) {
          lastTriggeredRef.current = triggerId;

          const title =
            key === 'Imsak'
              ? 'Waktu Imsak Telah Tiba'
              : key === 'Maghrib'
                ? 'Waktu Berbuka Puasa · Maghrib'
                : `Waktu Sholat ${key}`;
          const subtitle = `${selectedCity.name} · ${currentHHMM} ${selectedCity.tzLabel}`;

          if (!Capacitor.isNativePlatform() && reminderSettings.soundEnabled) {
            setIsAdzanPlaying(true);
            playAdzanSound(activeMuadzinId, () => setIsAdzanPlaying(false));
          }

          setToastAlert({ title, subtitle });

          if (!Capacitor.isNativePlatform() && notificationPermission === 'granted' && 'Notification' in window) {
            try {
              const n = new Notification(title, {
                body: `${subtitle} · Ketuk untuk menghentikan adzan.`,
                icon: `${import.meta.env.BASE_URL}pwa-192x192.png`,
              });
              n.onclick = () => {
                stopAdzanSound();
                setIsAdzanPlaying(false);
                n.close();
              };
            } catch {
              // Ignore browser notification failure
            }
          }
        }
        break;
      }
    }
  }, [now, schedule, reminderSettings, selectedCity, todayISO, notificationPermission, activeMuadzinId]);

  const handleSelectCity = (city: CityOption) => {
    setSelectedCity(city);
    try {
      localStorage.setItem(CITY_STORAGE_KEY, JSON.stringify(city));
    } catch {
      // Ignore
    }
  };

  const handleChangeTheme = (mode: ThemeMode) => {
    setThemeMode(mode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore
    }
  };

  const handleUpdateReminders = (next: ReminderSettings) => {
    setReminderSettings(next);
    try {
      localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const handleRequestBrowserPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setNotificationPermission(result);
    } catch {
      // Ignore
    }
  };

  const eidData = useMemo(() => getEidCountdownData(now), [now]);
  const qiblaPreview = useMemo(() => calculateQibla(selectedCity.lat, selectedCity.lng), [selectedCity]);
  const featuredDoas = useMemo(() => DOA_COLLECTION.slice(0, 2), []);
  const currentYear = now.getFullYear();

  const handleTabChange = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9F7] text-[#111816] dark:bg-[#0B1110] dark:text-[#ECF2EF] transition-colors duration-200 pb-14 md:pb-0">
      <Header
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onOpenMenu={() => setIsMenuOpen(true)}
      />

      {/* In-App Prayer Reminder Toast */}
      {toastAlert && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 top-20 z-50 flex w-full max-w-sm items-start justify-between gap-3 rounded-2xl border border-emerald-700/30 bg-white p-4 shadow-lg dark:border-emerald-500/40 dark:bg-[#121B19]"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Bell className="h-4 w-4" />
            </div>
            <div>
              <p className="font-display text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                {toastAlert.title}
              </p>
              <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                {toastAlert.subtitle}
              </p>
              {isAdzanPlaying && (
                <button
                  type="button"
                  onClick={() => {
                    stopAdzanSound();
                    stopNativeAdzanPlayback();
                    setIsAdzanPlaying(false);
                  }}
                  className="mt-2 text-xs font-semibold text-emerald-700 underline dark:text-emerald-400"
                >
                  Hentikan suara adzan
                </button>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setToastAlert(null)}
            aria-label="Tutup pengingat"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-6 sm:px-6 sm:py-8">
        {activeTab === 'beranda' && (
          <div className="space-y-10">
            <EidCountdownWidget
              now={now}
              city={selectedCity}
              eidData={eidData}
              schedule={schedule}
              reminderEnabled={reminderSettings.enabled}
              onJumpToImsakiyah={() => handleTabChange('imsakiyah')}
              onOpenSettings={() => setIsMenuOpen(true)}
            />

            <PrayerScheduleSection
              now={now}
              city={selectedCity}
              schedule={schedule}
              loading={loadingSchedule}
              reminderEnabled={reminderSettings.enabled}
              onOpenSettings={() => setIsMenuOpen(true)}
            />

            {/* Quick Companions: Kompas Kiblat, Al-Qur'an Digital & Ribuan Doa */}
            <section aria-label="Pintasan Ibadah" className="grid gap-5 lg:grid-cols-3">
              <div className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-[#121B19]">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-emerald-800 dark:text-emerald-400">
                    <Navigation className="h-4 w-4" />
                    <span>Arah Kiblat · {selectedCity.name}</span>
                  </div>
                  <div className="font-mono-tabular text-3xl font-bold text-neutral-900 dark:text-neutral-100">
                    {qiblaPreview.bearingDegrees.toFixed(1)}° {qiblaPreview.cardinalLabel}
                  </div>
                  <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                    Jarak ke Ka’bah {qiblaPreview.distanceKm.toLocaleString('id-ID')} km. Buka kompas interaktif dengan kalibrasi sensor dan GPS presisi.
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-end border-t border-neutral-100 pt-4 dark:border-neutral-800">
                  <button
                    type="button"
                    onClick={() => handleTabChange('kiblat')}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-800 transition-colors hover:border-emerald-700 hover:text-emerald-800 dark:border-neutral-700 dark:bg-[#0B1110] dark:text-neutral-200 dark:hover:border-emerald-500 whitespace-nowrap"
                  >
                    <span>Buka Kompas Kiblat</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-[#121B19]">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-emerald-800 dark:text-emerald-400">
                    <BookOpen className="h-4 w-4" />
                    <span>Al-Qur’an Digital</span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-neutral-900 dark:text-neutral-100">
                    114 Surah & Audio Murottal
                  </h2>
                  <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                    Teks Arab Utsmani, transliterasi Latin, terjemahan Kemenag, penanda ayat terakhir, dan pemutar audio qari pilihan.
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-end border-t border-neutral-100 pt-4 dark:border-neutral-800">
                  <button
                    type="button"
                    onClick={() => handleTabChange('quran')}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-800 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 whitespace-nowrap"
                  >
                    <span>Buka Al-Qur’an</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-[#121B19]">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-400">
                    <HeartHandshake className="h-4 w-4" />
                    <span>Ribuan Doa & Tasbih</span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-neutral-900 dark:text-neutral-100">
                    {featuredDoas[1].title}
                  </h2>
                  <p className="text-right font-arabic text-xl leading-loose text-neutral-950 dark:text-neutral-50">
                    {featuredDoas[1].arabic}
                  </p>
                  <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                    “{featuredDoas[1].translation}”
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-neutral-100 pt-4 dark:border-neutral-800">
                  <span className="text-xs text-neutral-500 dark:text-neutral-400">1.590+ doa</span>
                  <button
                    type="button"
                    onClick={() => handleTabChange('doa')}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-800 transition-colors hover:border-emerald-700 hover:text-emerald-800 dark:border-neutral-700 dark:bg-[#0B1110] dark:text-neutral-200 dark:hover:border-emerald-500 whitespace-nowrap"
                  >
                    <span>Cari Doa</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'imsakiyah' && <ImsakiyahTable city={selectedCity} todayISO={todayISO} />}

        {activeTab === 'kiblat' && (
          <QiblaSection city={selectedCity} onSelectCityCoords={handleSelectCity} />
        )}

        {activeTab === 'quran' && <QuranSection />}

        {activeTab === 'doa' && <DoaSection />}
      </main>

      <footer className="border-t border-neutral-200/80 bg-white/50 py-3 dark:border-neutral-800/80 dark:bg-[#0B1110] no-print">
        <div className="mx-auto flex max-w-6xl items-center justify-center px-4 text-xs text-neutral-500 sm:px-6 dark:text-neutral-400">
          <span>Lentera Ramadan @ {currentYear} | Aed Studio Creative</span>
        </div>
      </footer>

      <SettingsDrawer
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        selectedCity={selectedCity}
        onOpenCityModal={() => setIsCityModalOpen(true)}
        themeMode={themeMode}
        resolvedDark={resolvedDark}
        onChangeTheme={handleChangeTheme}
        reminderSettings={reminderSettings}
        notificationPermission={notificationPermission}
        backgroundStatus={backgroundStatus}
        isAdzanPlaying={isAdzanPlaying}
        onSetAdzanPlaying={setIsAdzanPlaying}
        onUpdateReminderSettings={handleUpdateReminders}
        onRequestBrowserPermission={handleRequestBrowserPermission}
        onTestAlertToast={() => {
          triggerBackgroundTestNotification(selectedCity, reminderSettings.soundEnabled, activeMuadzinId);
          setToastAlert({
            title: 'Uji Suara Adzan & Notifikasi',
            subtitle: `Memutar adzan pilihan · ${selectedCity.name}.`,
          });
        }}
        appVersion={appVersion}
        checkingUpdate={checkingUpdate}
        updateFeedback={updateFeedback}
        availableUpdate={availableUpdate}
        onCheckForUpdate={() => runUpdateCheck(true)}
      />

      <CityModal
        isOpen={isCityModalOpen}
        selectedCity={selectedCity}
        onSelect={handleSelectCity}
        onClose={() => setIsCityModalOpen(false)}
      />

      {isUpdateModalOpen && availableUpdate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="update-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => setIsUpdateModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-5 shadow-xl dark:border-neutral-800 dark:bg-[#121B19]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="update-dialog-title"
                  className="font-display text-base font-semibold text-neutral-900 dark:text-neutral-100"
                >
                  Pembaruan Tersedia
                </h2>
                <p className="mt-0.5 text-xs font-medium text-emerald-800 dark:text-emerald-400">
                  v{availableUpdate.currentVersion} → v{availableUpdate.latestVersion}
                  {availableUpdate.assetSizeBytes
                    ? ` · ${formatBytes(availableUpdate.assetSizeBytes)}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsUpdateModalOpen(false)}
                aria-label="Tutup dialog pembaruan"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {availableUpdate.releaseNotes && (
              <p className="mt-3 max-h-40 overflow-y-auto whitespace-pre-line rounded-xl bg-neutral-50 p-3 text-xs leading-relaxed text-neutral-600 dark:bg-[#0B1110] dark:text-neutral-400">
                {availableUpdate.releaseNotes}
              </p>
            )}

            <p className="mt-3 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
              Pasang APK terbaru langsung di atas versi lama agar pengaturan kota dan pengingat tetap tersimpan.
            </p>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  dismissUpdateTag(availableUpdate.tagName);
                  setIsUpdateModalOpen(false);
                }}
                className="min-h-[40px] rounded-xl border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 dark:border-neutral-700 dark:bg-[#0B1110] dark:text-neutral-200"
              >
                Nanti Saja
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsUpdateModalOpen(false);
                  openUpdateDownload(availableUpdate.downloadUrl);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-800 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Unduh Pembaruan</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {isExitConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => setIsExitConfirmOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-5 shadow-xl dark:border-neutral-800 dark:bg-[#121B19]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              id="exit-confirm-title"
              className="font-display text-base font-semibold text-neutral-900 dark:text-neutral-100"
            >
              Keluar dari Aplikasi?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
              Apakah Anda yakin ingin keluar dari Lentera Ramadan? Pengingat waktu sholat dan suara adzan tetap aktif di latar belakang.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsExitConfirmOpen(false)}
                className="min-h-[40px] rounded-xl border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 dark:border-neutral-700 dark:bg-[#0B1110] dark:text-neutral-200"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsExitConfirmOpen(false);
                  exitNativeApp();
                }}
                className="min-h-[40px] rounded-xl bg-emerald-800 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-700"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
