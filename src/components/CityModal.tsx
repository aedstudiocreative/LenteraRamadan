import { LocateFixed, MapPin, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { INDONESIAN_CITIES } from '../data/cities';
import { CityOption } from '../types/ramadan';

interface CityModalProps {
  isOpen: boolean;
  selectedCity: CityOption;
  onSelect: (city: CityOption) => void;
  onClose: () => void;
}

export function CityModal({ isOpen, selectedCity, onSelect, onClose }: CityModalProps) {
  const [query, setQuery] = useState('');
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [gpsError, setGpsError] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return INDONESIAN_CITIES;
    return INDONESIAN_CITIES.filter(
      (c) => c.name.toLowerCase().includes(q) || c.province.toLowerCase().includes(q)
    );
  }, [query]);

  if (!isOpen) return null;

  const handleUseGPS = () => {
    if (!navigator.geolocation) {
      setGpsStatus('error');
      setGpsError('Browser Anda tidak mendukung geolokasi.');
      return;
    }

    setGpsStatus('loading');
    setGpsError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        // Infer Indonesian timezone roughly by longitude
        let tzLabel: 'WIB' | 'WITA' | 'WIT' = 'WIB';
        let tzOffsetHours = 7;
        if (lng >= 126.5) {
          tzLabel = 'WIT';
          tzOffsetHours = 9;
        } else if (lng >= 114.5) {
          tzLabel = 'WITA';
          tzOffsetHours = 8;
        }

        // Find nearest city name for clear human display
        let nearest = INDONESIAN_CITIES[0];
        let minDist = Infinity;
        for (const c of INDONESIAN_CITIES) {
          const dist = Math.hypot(c.lat - lat, c.lng - lng);
          if (dist < minDist) {
            minDist = dist;
            nearest = c;
          }
        }

        const customCity: CityOption = {
          id: `gps_${lat.toFixed(2)}_${lng.toFixed(2)}`,
          name: `Sekitar ${nearest.name}`,
          province: 'Lokasi GPS Anda',
          lat,
          lng,
          tzLabel,
          tzOffsetHours,
          kemenagId: minDist <= 0.65 ? nearest.kemenagId : undefined,
        };
        setGpsStatus('idle');
        onSelect(customCity);
        onClose();
      },
      () => {
        setGpsStatus('error');
        setGpsError('Izin lokasi ditolak atau GPS tidak tersedia. Pilih kota dari daftar di bawah.');
      },
      { timeout: 8000 }
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="city-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xl dark:border-neutral-800 dark:bg-[#121B19]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 dark:border-neutral-800">
          <div>
            <h2 id="city-modal-title" className="font-display text-base font-semibold text-neutral-900 dark:text-neutral-100">
              Pilih Kota & Zona Waktu
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
              Menyesuaikan jadwal imsakiyah dan pengingat waktu sholat
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pilihan kota"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <button
            type="button"
            onClick={handleUseGPS}
            disabled={gpsStatus === 'loading'}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-700/30 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900 transition-colors hover:bg-emerald-100 disabled:opacity-60 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-200 dark:hover:bg-emerald-900/50"
          >
            <LocateFixed className="h-4 w-4" />
            <span>{gpsStatus === 'loading' ? 'Mendeteksi koordinat...' : 'Gunakan Lokasi GPS Saya'}</span>
          </button>

          {gpsStatus === 'error' && (
            <p className="text-xs text-amber-700 dark:text-amber-400">{gpsError}</p>
          )}

          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama kota atau provinsi..."
              className="min-h-[44px] w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-10 pr-4 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-emerald-700 focus:outline-none dark:border-neutral-800 dark:bg-[#0B1110] dark:text-neutral-100 dark:placeholder:text-neutral-500 dark:focus:border-emerald-500"
            />
          </div>

          <div className="max-h-72 divide-y divide-neutral-100 overflow-y-auto rounded-xl border border-neutral-200 dark:divide-neutral-800/80 dark:border-neutral-800">
            {filtered.length === 0 ? (
              <div className="p-6 text-center text-sm text-neutral-500 dark:text-neutral-400">
                Kota tidak ditemukan. Coba kata kunci lain atau gunakan GPS.
              </div>
            ) : (
              filtered.map((city) => {
                const isSelected = city.id === selectedCity.id;
                return (
                  <button
                    key={city.id}
                    type="button"
                    onClick={() => {
                      onSelect(city);
                      onClose();
                    }}
                    className={`flex min-h-[48px] w-full items-center justify-between px-4 py-2.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-emerald-50/90 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200'
                        : 'hover:bg-neutral-50 dark:hover:bg-neutral-900/40'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <MapPin
                        className={`h-4 w-4 shrink-0 ${
                          isSelected ? 'text-emerald-700 dark:text-emerald-400' : 'text-neutral-400'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-neutral-900 dark:text-neutral-100">
                          {city.name}
                        </div>
                        <div className="truncate text-xs text-neutral-500 dark:text-neutral-400">
                          {city.province}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs font-medium text-neutral-500 dark:text-neutral-400 shrink-0 ml-3">
                      {city.tzLabel}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
