import { Bookmark, BookmarkCheck, Check, Copy, Plus, RotateCcw, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { DOA_COLLECTION } from '../data/doas';
import { DoaCategory, DoaItem } from '../types/ramadan';

const FAVORITE_DOA_KEY = 'lentera_doa_favorites_v1';
const TASBIH_COUNT_KEY = 'lentera_tasbih_count_v1';
const PAGE_SIZE = 24;

const TASBIH_PHRASES = [
  { label: 'Subhanallah', arabic: 'سُبْحَانَ اللّٰهِ' },
  { label: 'Alhamdulillah', arabic: 'اَلْحَمْدُ لِلّٰهِ' },
  { label: 'Allahu Akbar', arabic: 'اَللّٰهُ اَكْبَرُ' },
  { label: 'Astaghfirullah', arabic: 'اَسْتَغْفِرُ اللّٰهَ' },
];

type CategoryFilter = 'all' | DoaCategory | 'favorit';

export function DoaSection() {
  const [catalog, setCatalog] = useState<DoaItem[]>(DOA_COLLECTION);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAVORITE_DOA_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  // Load 1,592+ authentic Doas lazily from /data/doa-katalog.json and merge with core DOA_COLLECTION
  useEffect(() => {
    let cancelled = false;
    fetch(`${import.meta.env.BASE_URL}data/doa-katalog.json`)
      .then((res) => (res.ok ? res.json() : []))
      .then((extra: DoaItem[]) => {
        if (cancelled || !Array.isArray(extra) || extra.length === 0) {
          setLoadingCatalog(false);
          return;
        }
        const seen = new Set(DOA_COLLECTION.map((d) => d.title.toLowerCase()));
        const merged = [...DOA_COLLECTION];
        for (const item of extra) {
          const key = item.title.toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            merged.push(item);
          }
        }
        setCatalog(merged);
        setLoadingCatalog(false);
      })
      .catch(() => {
        if (!cancelled) setLoadingCatalog(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Reset pagination whenever filter or search changes
  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [category, searchQuery]);

  // Tasbih Digital state
  const [tasbihCount, setTasbihCount] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(TASBIH_COUNT_KEY);
      return saved ? parseInt(saved, 10) || 0 : 0;
    } catch {
      return 0;
    }
  });
  const [tasbihTarget, setTasbihTarget] = useState<33 | 99 | 0>(33);
  const [phraseIdx, setPhraseIdx] = useState(0);

  const updateTasbih = (next: number) => {
    setTasbihCount(next);
    try {
      localStorage.setItem(TASBIH_COUNT_KEY, String(next));
    } catch {
      // Ignore
    }
  };

  const toggleFavorite = (id: string) => {
    const next = favorites.includes(id)
      ? favorites.filter((item) => item !== id)
      : [...favorites, id];
    setFavorites(next);
    try {
      localStorage.setItem(FAVORITE_DOA_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const handleCopy = (id: string, title: string, arabic: string, latin: string, translation: string) => {
    const content = `${title}\n\n${arabic}\n${latin}\n"${translation}"`;
    navigator.clipboard?.writeText(content).then(() => {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    });
  };

  const filteredDoas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((doa) => {
      if (category === 'favorit' && !favorites.includes(doa.id)) return false;
      if (category !== 'all' && category !== 'favorit' && doa.category !== category) return false;
      if (!q) return true;
      return (
        doa.title.toLowerCase().includes(q) ||
        doa.translation.toLowerCase().includes(q) ||
        doa.latin.toLowerCase().includes(q) ||
        doa.source.toLowerCase().includes(q) ||
        (doa.group && doa.group.toLowerCase().includes(q))
      );
    });
  }, [catalog, category, searchQuery, favorites]);

  const visibleDoas = useMemo(
    () => filteredDoas.slice(0, visibleLimit),
    [filteredDoas, visibleLimit]
  );

  const activePhrase = TASBIH_PHRASES[phraseIdx];
  const tasbihProgress =
    tasbihTarget > 0
      ? Math.min(
          100,
          Math.round(
            (((tasbihCount % tasbihTarget) || (tasbihCount > 0 && tasbihCount % tasbihTarget === 0 ? tasbihTarget : 0)) /
              tasbihTarget) *
              100
          )
        )
      : 100;

  const getCategoryLabel = (cat: DoaCategory) => {
    switch (cat) {
      case 'ramadhan':
        return 'Puasa & Ramadhan';
      case 'dzikir':
        return 'Dzikir & Tidur';
      case 'alquran':
        return 'Doa Al-Qur’an';
      case 'asmaul-husna':
        return 'Asmaul Husna';
      default:
        return 'Doa Harian';
    }
  };

  return (
    <section className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            Ribuan Doa Harian, Ramadhan & Al-Qur’an
          </h1>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            <span className="tabular-nums font-semibold text-emerald-800 dark:text-emerald-400">
              {catalog.length.toLocaleString('id-ID')}
            </span>{' '}
            doa dan munajat lengkap dengan teks Arab, latin, terjemahan Indonesia, dan sumber riwayat.
          </p>
        </div>
      </div>

      {/* Tasbih Digital Companion Bar */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-neutral-800 dark:bg-[#121B19]">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
              <span className="font-semibold text-emerald-800 dark:text-emerald-400">Tasbih Digital</span>
              <span aria-hidden="true">·</span>
              <span>Target {tasbihTarget === 0 ? 'Bebas' : `${tasbihTarget}x`}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {TASBIH_PHRASES.map((phrase, idx) => (
                <button
                  key={phrase.label}
                  type="button"
                  onClick={() => setPhraseIdx(idx)}
                  className={`min-h-[34px] rounded-lg border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    phraseIdx === idx
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-200'
                      : 'border-neutral-200 text-neutral-600 hover:text-neutral-900 dark:border-neutral-800 dark:text-neutral-400'
                  }`}
                >
                  {phrase.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="text-right">
              <div className="font-arabic text-xl text-neutral-900 dark:text-neutral-100">
                {activePhrase.arabic}
              </div>
              <div className="font-mono-tabular text-xs text-neutral-500 dark:text-neutral-400">
                Hitungan: <strong className="text-base text-neutral-950 dark:text-neutral-100">{tasbihCount}</strong>
                {tasbihTarget > 0 ? ` / ${tasbihTarget}` : ''}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updateTasbih(tasbihCount + 1)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-800 px-5 py-2.5 text-sm font-semibold text-white transition-transform active:scale-95 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Hitung</span>
              </button>

              <select
                aria-label="Target hitungan tasbih"
                value={tasbihTarget}
                onChange={(e) => setTasbihTarget(Number(e.target.value) as 33 | 99 | 0)}
                className="min-h-[44px] rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs font-medium text-neutral-800 dark:border-neutral-800 dark:bg-[#0B1110] dark:text-neutral-200"
              >
                <option value={33}>33x</option>
                <option value={99}>99x</option>
                <option value={0}>Bebas</option>
              </select>

              <button
                type="button"
                onClick={() => updateTasbih(0)}
                aria-label="Reset tasbih"
                title="Reset hitungan"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-neutral-200 text-neutral-600 hover:bg-neutral-100 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {tasbihTarget > 0 && (
          <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
            <div
              className="h-full rounded-full bg-emerald-700 transition-all duration-200 dark:bg-emerald-500"
              style={{ width: `${tasbihProgress}%` }}
            />
          </div>
        )}
      </div>

      {/* Search & Category Filter Bar */}
      <div className="space-y-3">
        <div className="relative w-full">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari dari ribuan doa (contoh: rezeki, sahur, berbuka, orang tua, taubat, safar, Al-Baqarah)..."
            className="min-h-[48px] w-full rounded-xl border border-neutral-200 bg-white pl-11 pr-4 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-emerald-700 focus:outline-none dark:border-neutral-800 dark:bg-[#121B19] dark:text-neutral-100 dark:placeholder:text-neutral-500 dark:focus:border-emerald-500"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Kategori Doa"
            className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-neutral-200 bg-neutral-100/80 p-1 dark:border-neutral-800 dark:bg-[#121B19]"
          >
            {[
              { id: 'all', label: 'Semua' },
              { id: 'ramadhan', label: 'Ramadhan' },
              { id: 'harian', label: 'Harian' },
              { id: 'alquran', label: 'Doa Al-Qur’an' },
              { id: 'asmaul-husna', label: 'Asmaul Husna' },
              { id: 'dzikir', label: 'Dzikir & Sholat' },
              { id: 'favorit', label: `Tersimpan (${favorites.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id as CategoryFilter)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  category === tab.id
                    ? 'bg-white text-emerald-800 shadow-xs dark:bg-[#1C2A26] dark:text-emerald-300'
                    : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
            {loadingCatalog
              ? 'Memuat katalog lengkap...'
              : `Menampilkan ${visibleDoas.length.toLocaleString('id-ID')} dari ${filteredDoas.length.toLocaleString('id-ID')} hasil`}
          </span>
        </div>
      </div>

      {/* Doa Cards List */}
      {filteredDoas.length === 0 ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-10 text-center dark:border-neutral-800 dark:bg-[#121B19]">
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            {category === 'favorit'
              ? 'Belum ada doa yang disimpan. Ketuk ikon penanda untuk menyimpan doa pilihan.'
              : 'Tidak ada doa yang sesuai dengan kata kunci tersebut.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 lg:grid-cols-2">
            {visibleDoas.map((doa) => {
              const isFav = favorites.includes(doa.id);
              const isCopied = copiedId === doa.id;
              const categoryLabel = doa.group || getCategoryLabel(doa.category);

              return (
                <article
                  key={doa.id}
                  className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-[#121B19]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                          <span>{categoryLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span>{doa.source}</span>
                        </div>
                        <h2 className="mt-1 font-display text-lg font-bold text-neutral-900 dark:text-neutral-100">
                          {doa.title}
                        </h2>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleFavorite(doa.id)}
                          aria-label={isFav ? 'Hapus dari tersimpan' : 'Simpan doa'}
                          className={`flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg transition-colors ${
                            isFav
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200'
                          }`}
                        >
                          {isFav ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(doa.id, doa.title, doa.arabic, doa.latin, doa.translation)
                          }
                          aria-label="Salin doa"
                          className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
                        >
                          {isCopied ? <Check className="h-4 w-4 text-emerald-700" /> : <Copy className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <p className="mt-5 text-right font-arabic text-2xl leading-loose text-neutral-950 dark:text-neutral-50 sm:text-[26px]">
                      {doa.arabic}
                    </p>

                    {doa.latin && (
                      <p className="mt-4 text-sm italic leading-relaxed text-emerald-900/90 dark:text-emerald-300/90">
                        {doa.latin}
                      </p>
                    )}

                    <p className="mt-2 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
                      “{doa.translation}”
                    </p>
                  </div>
                </article>
              );
            })}
          </div>

          {visibleLimit < filteredDoas.length && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleLimit((n) => n + PAGE_SIZE)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-neutral-300 bg-white px-6 py-2.5 text-xs font-semibold text-neutral-800 transition-colors hover:border-emerald-700 hover:text-emerald-800 dark:border-neutral-700 dark:bg-[#121B19] dark:text-neutral-200 dark:hover:border-emerald-500"
              >
                <span>
                  Tampilkan {Math.min(PAGE_SIZE, filteredDoas.length - visibleLimit)} Doa Lagi (sisa{' '}
                  {(filteredDoas.length - visibleLimit).toLocaleString('id-ID')})
                </span>
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
