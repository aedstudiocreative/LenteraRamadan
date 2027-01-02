import { Capacitor } from '@capacitor/core';
import {
  Bell,
  BellOff,
  Check,
  Download,
  Info,
  MapPin,
  RefreshCw,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { CityOption, ReminderPrayers, ReminderSettings, ThemeMode } from '../types/ramadan';
import { AppVersionInfo, AvailableUpdateInfo, openUpdateDownload } from '../utils/appUpdater';
import { BackgroundSyncResult, stopNativeAdzanPlayback } from '../utils/notifications';
import { DEFAULT_MUADZIN_ID, MUADZIN_OPTIONS, playAdzanSound, stopAdzanSound } from '../utils/sound';
import { LenteraLogo } from './Header';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemeControl } from './ThemeControl';

interface SettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  selectedCity: CityOption;
  onOpenCityModal: () => void;
  themeMode: ThemeMode;
  resolvedDark: boolean;
  onChangeTheme: (mode: ThemeMode) => void;
  reminderSettings: ReminderSettings;
  notificationPermission: NotificationPermission | 'unsupported';
  backgroundStatus: BackgroundSyncResult;
  isAdzanPlaying: boolean;
  onSetAdzanPlaying: (playing: boolean) => void;
  onUpdateReminderSettings: (next: ReminderSettings) => void;
  onRequestBrowserPermission: () => void;
  onTestAlertToast: () => void;
  appVersion: AppVersionInfo;
  checkingUpdate: boolean;
  updateFeedback: string | null;
  availableUpdate: AvailableUpdateInfo | null;
  onCheckForUpdate: () => void;
}

const REMINDER_KEYS: (keyof ReminderPrayers)[] = ['Imsak', 'Subuh', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya'];

export function SettingsDrawer({
  isOpen,
  onClose,
  selectedCity,
  onOpenCityModal,
  themeMode,
  resolvedDark,
  onChangeTheme,
  reminderSettings,
  notificationPermission,
  backgroundStatus,
  isAdzanPlaying,
  onSetAdzanPlaying,
  onUpdateReminderSettings,
  onRequestBrowserPermission,
  onTestAlertToast,
  appVersion,
  checkingUpdate,
  updateFeedback,
  availableUpdate,
  onCheckForUpdate,
}: SettingsDrawerProps) {
  if (!isOpen) return null;

  const currentYear = new Date().getFullYear();
  const activeMuadzinId = reminderSettings.muadzinId || DEFAULT_MUADZIN_ID;

  const toggleMaster = () => {
    onUpdateReminderSettings({
      ...reminderSettings,
      enabled: !reminderSettings.enabled,
    });
  };

  const toggleSound = () => {
    onUpdateReminderSettings({
      ...reminderSettings,
      soundEnabled: !reminderSettings.soundEnabled,
    });
  };

  const handleSelectMuadzin = (muadzinId: string) => {
    onUpdateReminderSettings({
      ...reminderSettings,
      muadzinId,
    });
    if (isAdzanPlaying) {
      stopAdzanSound();
      stopNativeAdzanPlayback();
      onSetAdzanPlaying(false);
    }
  };

  const togglePrayerReminder = (key: keyof ReminderPrayers) => {
    onUpdateReminderSettings({
      ...reminderSettings,
      prayers: {
        ...reminderSettings.prayers,
        [key]: !reminderSettings.prayers[key],
      },
    });
  };

  const handleTestAdzan = () => {
    if (isAdzanPlaying) {
      stopAdzanSound();
      stopNativeAdzanPlayback();
      onSetAdzanPlaying(false);
      return;
    }
    onSetAdzanPlaying(true);
    if (!Capacitor.isNativePlatform()) {
      playAdzanSound(activeMuadzinId, () => onSetAdzanPlaying(false));
    }
    onTestAlertToast();
  };

  const backgroundStatusText = !reminderSettings.enabled
    ? 'Pengingat latar belakang dinonaktifkan'
    : backgroundStatus.mode === 'native-apk'
      ? `Alarm Android Native aktif (${backgroundStatus.scheduledCount} jadwal 7 hari ke depan; suara adzan langsung berbunyi otomatis saat masuk waktu, ketuk atau buka panah untuk menghentikan)`
      : notificationPermission === 'granted'
        ? backgroundStatus.mode === 'sw-trigger'
          ? `Alarm latar belakang Service Worker terjadwal (${backgroundStatus.scheduledCount} waktu sholat berikutnya)`
          : `Service Worker latar belakang aktif (${backgroundStatus.scheduledCount} jadwal tersinkron)`
        : 'Izinkan notifikasi agar pengingat suara adzan berjalan di latar belakang walau aplikasi tidak dibuka';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-settings-title"
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-l border-neutral-200 bg-[#F8F9F7] shadow-2xl dark:border-neutral-800 dark:bg-[#0B1110]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-neutral-200 bg-white px-5 py-4 dark:border-neutral-800 dark:bg-[#121B19]">
          <div className="flex items-center gap-2.5">
            <LenteraLogo className="h-6 w-6 shrink-0" />
            <h2
              id="drawer-settings-title"
              className="font-ramadan text-xl text-emerald-900 dark:text-emerald-300"
            >
              Pengaturan & Info
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup menu"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {/* 1. Pengaturan Tampilan / Dark Mode Otomatis (Posisi Paling Atas) */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
              Tampilan & Dark Mode Otomatis
            </h3>
            <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-[#121B19]">
              <ThemeControl mode={themeMode} resolvedDark={resolvedDark} onChange={onChangeTheme} />
            </div>
          </section>

          {/* 2. Pengaturan Lokasi */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
              Lokasi & Zona Waktu
            </h3>
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-[#121B19]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <MapPin className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                    {selectedCity.name}
                  </div>
                  <div className="truncate text-xs text-neutral-500 dark:text-neutral-400">
                    {selectedCity.province} · {selectedCity.tzLabel}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCityModal();
                }}
                className="min-h-[38px] rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-1.5 text-xs font-semibold text-neutral-800 transition-colors hover:border-emerald-700 hover:text-emerald-800 dark:border-neutral-700 dark:bg-[#0B1110] dark:text-neutral-200 whitespace-nowrap shrink-0"
              >
                Ubah Kota
              </button>
            </div>
          </section>

          {/* 3. Pengaturan Pengingat Adzan & Pilihan Muadzin */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
              Pengingat Suara Adzan & Notifikasi
            </h3>
            <div className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-[#121B19]">
              <div className="flex items-start gap-2.5">
                {reminderSettings.enabled ? (
                  <Bell className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                ) : (
                  <BellOff className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" />
                )}
                <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                  {backgroundStatusText}
                </p>
              </div>

              {/* Pilihan Pengumandang Adzan (Streaming Ringan) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="muadzin-select"
                  className="block text-xs font-medium text-neutral-700 dark:text-neutral-300"
                >
                  Suara Pengumandang Adzan (Streaming)
                </label>
                <select
                  id="muadzin-select"
                  value={activeMuadzinId}
                  onChange={(e) => handleSelectMuadzin(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-medium text-neutral-900 focus:border-emerald-700 focus:outline-none dark:border-neutral-800 dark:bg-[#0B1110] dark:text-neutral-100"
                >
                  {MUADZIN_OPTIONS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} · {m.origin}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={toggleMaster}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    reminderSettings.enabled
                      ? 'bg-emerald-800 text-white hover:bg-emerald-900 dark:bg-emerald-600'
                      : 'border border-neutral-300 bg-neutral-50 text-neutral-700 dark:border-neutral-700 dark:bg-[#0B1110] dark:text-neutral-300'
                  }`}
                >
                  {reminderSettings.enabled ? 'Pengingat Aktif' : 'Aktifkan Pengingat'}
                </button>

                <button
                  type="button"
                  onClick={toggleSound}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    reminderSettings.soundEnabled
                      ? 'border-emerald-700/40 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/50 dark:text-emerald-200'
                      : 'border-neutral-200 text-neutral-600 dark:border-neutral-800 dark:text-neutral-400'
                  }`}
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>{reminderSettings.soundEnabled ? 'Suara Adzan Aktif' : 'Suara Hening'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleTestAdzan}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:border-emerald-700 dark:border-neutral-700 dark:bg-[#0B1110] dark:text-neutral-200 whitespace-nowrap"
                >
                  {isAdzanPlaying ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                  <span>{isAdzanPlaying ? 'Hentikan Adzan' : 'Uji Suara Adzan'}</span>
                </button>
              </div>

              {notificationPermission !== 'unsupported' && notificationPermission !== 'granted' && (
                <button
                  type="button"
                  onClick={onRequestBrowserPermission}
                  className="w-full min-h-[40px] rounded-xl border border-amber-600/40 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200"
                >
                  Izinkan Notifikasi Latar Belakang
                </button>
              )}

              <div className="grid grid-cols-2 gap-2 border-t border-neutral-100 pt-3 dark:border-neutral-800">
                {REMINDER_KEYS.map((key) => {
                  const checked = reminderSettings.prayers[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => togglePrayerReminder(key)}
                      disabled={!reminderSettings.enabled}
                      className={`flex min-h-[40px] items-center justify-between rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                        checked && reminderSettings.enabled
                          ? 'border-emerald-700/50 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-200'
                          : 'border-neutral-200 bg-neutral-50/60 text-neutral-600 dark:border-neutral-800 dark:bg-[#0B1110] dark:text-neutral-400'
                      }`}
                    >
                      <span>{key}</span>
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded ${
                          checked && reminderSettings.enabled
                            ? 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-neutral-950'
                            : 'border border-neutral-300 dark:border-neutral-700'
                        }`}
                      >
                        {checked && reminderSettings.enabled && <Check className="h-3 w-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 4. Instalasi Aplikasi */}
          <PWAInstallButton />

          {/* 5. Info Tentang Aplikasi */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
              Tentang Aplikasi
            </h3>
            <div className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 text-xs leading-relaxed text-neutral-600 dark:border-neutral-800 dark:bg-[#121B19] dark:text-neutral-400">
              <div className="flex items-center gap-2.5">
                <Info className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <span className="font-ramadan text-lg text-neutral-900 dark:text-neutral-100">
                  Lentera Ramadan · Versi {appVersion.versionName}
                </span>
              </div>
              <p>
                Aplikasi pendamping ibadah harian dan Ramadhan dengan jadwal imsakiyah standar Kemenag RI, pilihan suara pengumandang adzan, kompas arah kiblat trigonometri bola, Al-Qur’an digital 114 surah lengkap audio murottal, 1.590+ katalog doa, tasbih digital, hitung mundur Idul Fitri, serta mode gelap otomatis Maghrib–Subuh.
              </p>
              <div className="space-y-1 border-t border-neutral-100 pt-3 dark:border-neutral-800">
                <div className="flex justify-between gap-2">
                  <span>Hisab Waktu Sholat</span>
                  <span className="font-medium text-neutral-800 dark:text-neutral-200">Kemenag RI / Aladhan</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Al-Qur’an & Doa</span>
                  <span className="font-medium text-neutral-800 dark:text-neutral-200">EQuran.id & Hisnul Muslim</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Dukungan Build</span>
                  <span className="font-medium text-neutral-800 dark:text-neutral-200">PWA & Android APK (GitHub)</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Pengembang</span>
                  <span className="font-medium text-neutral-800 dark:text-neutral-200">Aed Studio Creative</span>
                </div>
              </div>
              <div className="space-y-2 border-t border-neutral-100 pt-3 dark:border-neutral-800">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onCheckForUpdate}
                    disabled={checkingUpdate}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-1.5 text-xs font-semibold text-neutral-800 transition-colors hover:border-emerald-700 hover:text-emerald-800 disabled:opacity-60 dark:border-neutral-700 dark:bg-[#0B1110] dark:text-neutral-200 dark:hover:border-emerald-500"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
                    <span>{checkingUpdate ? 'Memeriksa...' : 'Periksa Pembaruan'}</span>
                  </button>
                  {availableUpdate && (
                    <button
                      type="button"
                      onClick={() => openUpdateDownload(availableUpdate.downloadUrl)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Unduh v{availableUpdate.latestVersion}</span>
                    </button>
                  )}
                </div>
                {updateFeedback && (
                  <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                    {updateFeedback}
                  </p>
                )}
              </div>
              <div className="border-t border-neutral-100 pt-2.5 text-[11px] text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
                Lentera Ramadan @ {currentYear} | Aed Studio Creative
              </div>
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
