import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Pause,
  Play,
  RotateCcw,
  Search,
  Volume2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { QuranBookmark, SurahDetail, SurahSummary } from '../types/ramadan';
import { fetchAllSurahs, fetchSurahDetail, QARI_OPTIONS } from '../utils/quranApi';

const BOOKMARK_STORAGE_KEY = 'lentera_quran_bookmark_v1';
const FAVORITE_SURAHS_KEY = 'lentera_quran_favorites_v1';

export function QuranSection() {
  const [surahs, setSurahs] = useState<SurahSummary[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState('');

  const [selectedSurah, setSelectedSurah] = useState<SurahDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'Mekah' | 'Madinah' | 'saved'>('all');

  const [qariId, setQariId] = useState('05');
  const [showLatin, setShowLatin] = useState(true);
  const [showTranslation, setShowTranslation] = useState(true);
  const [arabicScale, setArabicScale] = useState<number>(2); // 1=24px, 2=28px, 3=34px, 4=40px

  const [playingAudioKey, setPlayingAudioKey] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [bookmark, setBookmark] = useState<QuranBookmark | null>(() => {
    try {
      const raw = localStorage.getItem(BOOKMARK_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as QuranBookmark) : null;
    } catch {
      return null;
    }
  });

  const [favoriteSurahs, setFavoriteSurahs] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(FAVORITE_SURAHS_KEY);
      return raw ? (JSON.parse(raw) as number[]) : [];
    } catch {
      return [];
    }
  });

  const loadSurahList = () => {
    setLoadingList(true);
    setListError('');
    fetchAllSurahs()
      .then((data) => {
        setSurahs(data);
        setLoadingList(false);
      })
      .catch((err) => {
        setListError(err?.message || 'Gagal memuat daftar surah.');
        setLoadingList(false);
      });
  };

  useEffect(() => {
    loadSurahList();
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPlayingAudioKey(null);
  };

  const openSurah = async (nomor: number, scrollToAyat?: number) => {
    stopAudio();
    setLoadingDetail(true);
    setDetailError('');
    try {
      const detail = await fetchSurahDetail(nomor);
      setSelectedSurah(detail);
      setLoadingDetail(false);
      if (scrollToAyat) {
        window.setTimeout(() => {
          const el = document.getElementById(`ayat-${nomor}-${scrollToAyat}`);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 120);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err: any) {
      setDetailError(err?.message || 'Gagal memuat ayat surah.');
      setLoadingDetail(false);
    }
  };

  const handleToggleAudio = (key: string, url?: string) => {
    if (!url) return;
    if (playingAudioKey === key && audioRef.current) {
      stopAudio();
      return;
    }
    stopAudio();
    const audio = new Audio(url);
    audioRef.current = audio;
    setPlayingAudioKey(key);
    audio.play().catch(() => {
      setPlayingAudioKey(null);
    });
    audio.onended = () => {
      setPlayingAudioKey(null);
    };
  };

  const saveBookmark = (surahNomor: number, surahNama: string, ayatNomor: number) => {
    const next: QuranBookmark = {
      surahNomor,
      surahNama,
      ayatNomor,
      savedAt: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
    };
    setBookmark(next);
    try {
      localStorage.setItem(BOOKMARK_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota
    }
  };

  const toggleFavoriteSurah = (nomor: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = favoriteSurahs.includes(nomor)
      ? favoriteSurahs.filter((n) => n !== nomor)
      : [...favoriteSurahs, nomor];
    setFavoriteSurahs(next);
    try {
      localStorage.setItem(FAVORITE_SURAHS_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const handleCopyAyat = (surahName: string, ayatNomor: number, arabic: string, translation: string) => {
    const text = `${arabic}\n\n"${translation}"\n(QS. ${surahName}: ${ayatNomor})`;
    navigator.clipboard?.writeText(text).then(() => {
      const k = `${surahName}-${ayatNomor}`;
      setCopiedKey(k);
      window.setTimeout(() => setCopiedKey(null), 1800);
    });
  };

  const filteredSurahs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return surahs.filter((s) => {
      if (filterType === 'Mekah' && s.tempatTurun !== 'Mekah') return false;
      if (filterType === 'Madinah' && s.tempatTurun !== 'Madinah') return false;
      if (filterType === 'saved' && !favoriteSurahs.includes(s.nomor)) return false;
      if (!q) return true;
      return (
        s.namaLatin.toLowerCase().includes(q) ||
        s.arti.toLowerCase().includes(q) ||
        String(s.nomor) === q
      );
    });
  }, [surahs, searchQuery, filterType, favoriteSurahs]);

  const arabicSizeClass =
    arabicScale === 1
      ? 'text-2xl sm:text-2xl'
      : arabicScale === 2
        ? 'text-2xl sm:text-3xl'
        : arabicScale === 3
          ? 'text-3xl sm:text-4xl'
          : 'text-4xl sm:text-[42px]';

  // Surah Detail Reader View
  if (selectedSurah || loadingDetail || detailError) {
    if (loadingDetail) {
      return (
        <section className="space-y-6">
          <button
            type="button"
            onClick={() => {
              stopAudio();
              setSelectedSurah(null);
              setDetailError('');
            }}
            className="inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-100"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke Daftar Surah</span>
          </button>
          <div className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-[#121B19]">
            <div className="h-8 w-56 animate-pulse rounded bg-neutral-200 dark:bg-neutral-800" />
            <div className="h-28 w-full animate-pulse rounded-xl bg-neutral-100 dark:bg-neutral-800/60" />
            <div className="h-28 w-full animate-pulse rounded-xl bg-neutral-100 dark:bg-neutral-800/60" />
          </div>
        </section>
      );
    }

    if (detailError || !selectedSurah) {
      return (
        <section className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-8 text-center dark:border-neutral-800 dark:bg-[#121B19]">
          <p className="text-sm text-neutral-700 dark:text-neutral-300">{detailError || 'Surah tidak dapat dimuat.'}</p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setDetailError('');
                setSelectedSurah(null);
              }}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-neutral-300 px-4 py-2 text-xs font-semibold text-neutral-700 dark:border-neutral-700 dark:text-neutral-200"
            >
              Kembali
            </button>
          </div>
        </section>
      );
    }

    const fullAudioUrl = selectedSurah.audioFull?.[qariId];
    const isPlayingFull = playingAudioKey === `full-${selectedSurah.nomor}`;

    return (
      <section className="space-y-6">
        {/* Top Reader Navigation & Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              stopAudio();
              setSelectedSurah(null);
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-800 transition-colors hover:border-emerald-700 hover:text-emerald-800 dark:border-neutral-800 dark:bg-[#121B19] dark:text-neutral-200 dark:hover:border-emerald-500 whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Daftar Surah</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Pilih Qari Murottal"
              value={qariId}
              onChange={(e) => {
                stopAudio();
                setQariId(e.target.value);
              }}
              className="min-h-[40px] rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 focus:border-emerald-700 focus:outline-none dark:border-neutral-800 dark:bg-[#121B19] dark:text-neutral-200"
            >
              {QARI_OPTIONS.map((q) => (
                <option key={q.id} value={q.id}>
                  Qari: {q.name}
                </option>
              ))}
            </select>

            {fullAudioUrl && (
              <button
                type="button"
                onClick={() => handleToggleAudio(`full-${selectedSurah.nomor}`, fullAudioUrl)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-emerald-800 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 whitespace-nowrap"
              >
                {isPlayingFull ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlayingFull ? 'Jeda Surah' : 'Putar Surah'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Surah Header Card */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8 dark:border-neutral-800 dark:bg-[#121B19]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                <span className="font-mono-tabular">Surah ke-{selectedSurah.nomor}</span>
                <span aria-hidden="true">·</span>
                <span>{selectedSurah.tempatTurun}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{selectedSurah.jumlahAyat} Ayat</span>
              </div>
              <h1 className="mt-1.5 font-display text-2xl font-bold text-neutral-900 dark:text-neutral-100 sm:text-3xl">
                {selectedSurah.namaLatin}
              </h1>
              <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
                Arti: {selectedSurah.arti}
              </p>
            </div>

            <div className="font-arabic text-3xl text-emerald-800 dark:text-emerald-400 sm:text-4xl">
              {selectedSurah.nama}
            </div>
          </div>

          {/* Reading Preferences Bar */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-4 dark:border-neutral-800">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowLatin((v) => !v)}
                className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  showLatin
                    ? 'border-emerald-700/40 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/50 dark:text-emerald-200'
                    : 'border-neutral-200 text-neutral-600 dark:border-neutral-800 dark:text-neutral-400'
                }`}
              >
                Transliterasi Latin
              </button>
              <button
                type="button"
                onClick={() => setShowTranslation((v) => !v)}
                className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  showTranslation
                    ? 'border-emerald-700/40 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/50 dark:text-emerald-200'
                    : 'border-neutral-200 text-neutral-600 dark:border-neutral-800 dark:text-neutral-400'
                }`}
              >
                Terjemahan Indonesia
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="mr-1 text-xs text-neutral-500 dark:text-neutral-400">Ukuran Arab:</span>
              <button
                type="button"
                onClick={() => setArabicScale((s) => Math.max(1, s - 1))}
                disabled={arabicScale <= 1}
                className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 disabled:opacity-40 dark:border-neutral-800 dark:text-neutral-300"
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => setArabicScale((s) => Math.min(4, s + 1))}
                disabled={arabicScale >= 4}
                className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 disabled:opacity-40 dark:border-neutral-800 dark:text-neutral-300"
              >
                A+
              </button>
            </div>
          </div>

          {selectedSurah.nomor !== 1 && selectedSurah.nomor !== 9 && (
            <div className="mt-6 border-t border-neutral-100 pt-6 text-center font-arabic text-2xl text-neutral-900 dark:border-neutral-800 dark:text-neutral-100 sm:text-3xl">
              بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ
            </div>
          )}
        </div>

        {/* Ayat List */}
        <div className="divide-y divide-neutral-200 rounded-2xl border border-neutral-200 bg-white dark:divide-neutral-800 dark:border-neutral-800 dark:bg-[#121B19]">
          {selectedSurah.ayat.map((ayat) => {
            const ayatAudioUrl = ayat.audio?.[qariId];
            const audioKey = `ayat-${selectedSurah.nomor}-${ayat.nomorAyat}`;
            const isPlayingThis = playingAudioKey === audioKey;
            const isBookmarked =
              bookmark?.surahNomor === selectedSurah.nomor && bookmark?.ayatNomor === ayat.nomorAyat;
            const isCopied = copiedKey === `${selectedSurah.namaLatin}-${ayat.nomorAyat}`;

            return (
              <article
                key={ayat.nomorAyat}
                id={`ayat-${selectedSurah.nomor}-${ayat.nomorAyat}`}
                className={`p-5 sm:p-7 transition-colors ${
                  isBookmarked ? 'bg-emerald-50/40 dark:bg-emerald-950/20' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono-tabular text-xs font-semibold text-emerald-800 dark:text-emerald-400">
                    QS. {selectedSurah.nomor}:{ayat.nomorAyat}
                  </span>

                  <div className="flex items-center gap-1">
                    {ayatAudioUrl && (
                      <button
                        type="button"
                        onClick={() => handleToggleAudio(audioKey, ayatAudioUrl)}
                        aria-label={isPlayingThis ? 'Hentikan audio ayat' : 'Putar audio ayat'}
                        className={`flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg transition-colors ${
                          isPlayingThis
                            ? 'bg-emerald-800 text-white dark:bg-emerald-600'
                            : 'text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100'
                        }`}
                      >
                        {isPlayingThis ? <Pause className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        saveBookmark(selectedSurah.nomor, selectedSurah.namaLatin, ayat.nomorAyat)
                      }
                      aria-label="Tandai terakhir dibaca"
                      title="Tandai terakhir dibaca"
                      className={`flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg transition-colors ${
                        isBookmarked
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100'
                      }`}
                    >
                      {isBookmarked ? (
                        <BookmarkCheck className="h-4 w-4" />
                      ) : (
                        <Bookmark className="h-4 w-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleCopyAyat(
                          selectedSurah.namaLatin,
                          ayat.nomorAyat,
                          ayat.teksArab,
                          ayat.teksIndonesia
                        )
                      }
                      aria-label="Salin ayat"
                      title="Salin ayat"
                      className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
                    >
                      {isCopied ? <Check className="h-4 w-4 text-emerald-700" /> : <Copy className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <p className={`mt-5 text-right font-arabic text-neutral-950 dark:text-neutral-50 ${arabicSizeClass}`}>
                  {ayat.teksArab}
                </p>

                {showLatin && ayat.teksLatin && (
                  <p className="mt-4 text-sm italic leading-relaxed text-emerald-900/90 dark:text-emerald-300/90">
                    {ayat.teksLatin}
                  </p>
                )}

                {showTranslation && (
                  <p className="mt-2.5 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
                    {ayat.teksIndonesia}
                  </p>
                )}
              </article>
            );
          })}
        </div>

        {/* Bottom Prev / Next Surah Navigation */}
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            disabled={selectedSurah.nomor <= 1}
            onClick={() => openSurah(selectedSurah.nomor - 1)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-800 disabled:opacity-40 dark:border-neutral-800 dark:bg-[#121B19] dark:text-neutral-200"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Surah Sebelumnya</span>
          </button>

          <button
            type="button"
            disabled={selectedSurah.nomor >= 114}
            onClick={() => openSurah(selectedSurah.nomor + 1)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-800 disabled:opacity-40 dark:border-neutral-800 dark:bg-[#121B19] dark:text-neutral-200"
          >
            <span>Surah Berikutnya</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    );
  }

  // Surah Directory View
  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            Al-Qur’an Digital
          </h1>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            114 Surah lengkap dengan teks Arab Utsmani, transliterasi Latin, terjemahan Kemenag, dan audio murottal.
          </p>
        </div>

        {bookmark && (
          <button
            type="button"
            onClick={() => openSurah(bookmark.surahNomor, bookmark.ayatNomor)}
            className="inline-flex min-h-[44px] items-center gap-2.5 rounded-xl border border-emerald-700/30 bg-emerald-50 px-4 py-2 text-left text-xs font-medium text-emerald-900 transition-colors hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-200"
          >
            <BookmarkCheck className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <div>
              <div className="font-semibold">Lanjutkan Bacaan</div>
              <div className="text-[11px] opacity-85">
                {bookmark.surahNama} · Ayat {bookmark.ayatNomor}
              </div>
            </div>
          </button>
        )}
      </div>

      {/* Search & Filter Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama surah, arti, atau nomor..."
            className="min-h-[44px] w-full rounded-xl border border-neutral-200 bg-white pl-10 pr-4 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-emerald-700 focus:outline-none dark:border-neutral-800 dark:bg-[#121B19] dark:text-neutral-100 dark:placeholder:text-neutral-500 dark:focus:border-emerald-500"
          />
        </div>

        <div
          role="group"
          aria-label="Filter Surah"
          className="inline-flex items-center gap-1 rounded-xl border border-neutral-200 bg-neutral-100/80 p-1 dark:border-neutral-800 dark:bg-[#121B19]"
        >
          {[
            { id: 'all', label: 'Semua' },
            { id: 'Mekah', label: 'Makkiyah' },
            { id: 'Madinah', label: 'Madaniyah' },
            { id: 'saved', label: `Favorit (${favoriteSurahs.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterType(tab.id as typeof filterType)}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                filterType === tab.id
                  ? 'bg-white text-emerald-800 shadow-xs dark:bg-[#1C2A26] dark:text-emerald-300'
                  : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Surah Grid */}
      {loadingList ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 12 }).map((_, i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-[#121B19]"
            />
          ))}
        </div>
      ) : listError ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center dark:border-neutral-800 dark:bg-[#121B19]">
          <p className="text-sm text-neutral-700 dark:text-neutral-300">{listError}</p>
          <button
            type="button"
            onClick={loadSurahList}
            className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-emerald-800 px-4 py-2 text-xs font-semibold text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Coba Lagi</span>
          </button>
        </div>
      ) : filteredSurahs.length === 0 ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-10 text-center dark:border-neutral-800 dark:bg-[#121B19]">
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            {filterType === 'saved'
              ? 'Belum ada surah favorit yang ditandai.'
              : 'Surah tidak ditemukan untuk kata kunci tersebut.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredSurahs.map((surah) => {
            const isFav = favoriteSurahs.includes(surah.nomor);
            return (
              <div
                key={surah.nomor}
                onClick={() => openSurah(surah.nomor)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openSurah(surah.nomor);
                  }
                }}
                className="group flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-neutral-200 bg-white p-4 transition-colors hover:border-emerald-700/60 dark:border-neutral-800 dark:bg-[#121B19] dark:hover:border-emerald-500/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-neutral-100 font-mono-tabular text-xs font-semibold text-neutral-700 group-hover:bg-emerald-50 group-hover:text-emerald-800 dark:bg-[#0B1110] dark:text-neutral-300 dark:group-hover:bg-emerald-950/60 dark:group-hover:text-emerald-300">
                    {surah.nomor}
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                      {surah.namaLatin}
                    </h2>
                    <p className="truncate text-xs text-neutral-500 dark:text-neutral-400">
                      {surah.arti} · {surah.jumlahAyat} Ayat
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-arabic text-xl text-emerald-800 dark:text-emerald-400">
                    {surah.nama}
                  </span>
                  <button
                    type="button"
                    aria-label={isFav ? 'Hapus dari favorit' : 'Simpan surah favorit'}
                    onClick={(e) => toggleFavoriteSurah(surah.nomor, e)}
                    className={`flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg transition-colors ${
                      isFav
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-neutral-300 hover:text-neutral-600 dark:text-neutral-600 dark:hover:text-neutral-300'
                    }`}
                  >
                    {isFav ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
