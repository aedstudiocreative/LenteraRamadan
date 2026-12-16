import { Compass, LocateFixed, Navigation, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CityOption } from '../types/ramadan';
import { calculateQibla } from '../utils/qibla';

interface QiblaSectionProps {
  city: CityOption;
  onSelectCityCoords: (city: CityOption) => void;
}

interface DeviceOrientationWithWebkit extends DeviceOrientationEvent {
  webkitCompassHeading?: number;
}

export function QiblaSection({ city, onSelectCityCoords }: QiblaSectionProps) {
  const [heading, setHeading] = useState<number | null>(null);
  const [sensorActive, setSensorActive] = useState(false);
  const [sensorError, setSensorError] = useState('');
  const [needsIOSPermission, setNeedsIOSPermission] = useState(false);
  const [manualOffset, setManualOffset] = useState(0);
  const [gpsLoading, setGpsLoading] = useState(false);

  const qibla = useMemo(() => calculateQibla(city.lat, city.lng), [city.lat, city.lng]);

  useEffect(() => {
    const devEvent = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };

    if (typeof devEvent?.requestPermission === 'function') {
      setNeedsIOSPermission(true);
      return;
    }

    const handleOrientation = (e: Event) => {
      const ev = e as DeviceOrientationWithWebkit;
      if (typeof ev.webkitCompassHeading === 'number') {
        setHeading(ev.webkitCompassHeading);
        setSensorActive(true);
      } else if (typeof ev.alpha === 'number') {
        // Convert alpha (counter-clockwise from North) to clockwise compass bearing
        const compass = (360 - ev.alpha) % 360;
        setHeading(compass);
        setSensorActive(true);
      }
    };

    window.addEventListener('deviceorientationabsolute', handleOrientation, true);
    window.addEventListener('deviceorientation', handleOrientation, true);

    return () => {
      window.removeEventListener('deviceorientationabsolute', handleOrientation, true);
      window.removeEventListener('deviceorientation', handleOrientation, true);
    };
  }, []);

  const handleEnableIOSCompass = async () => {
    try {
      const devEvent = window.DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof devEvent?.requestPermission === 'function') {
        const res = await devEvent.requestPermission();
        if (res === 'granted') {
          setNeedsIOSPermission(false);
          const handleOrientation = (e: Event) => {
            const ev = e as DeviceOrientationWithWebkit;
            if (typeof ev.webkitCompassHeading === 'number') {
              setHeading(ev.webkitCompassHeading);
              setSensorActive(true);
            } else if (typeof ev.alpha === 'number') {
              setHeading((360 - ev.alpha) % 360);
              setSensorActive(true);
            }
          };
          window.addEventListener('deviceorientation', handleOrientation, true);
        } else {
          setSensorError('Izin sensor kompas ditolak oleh perangkat.');
        }
      }
    } catch {
      setSensorError('Sensor kompas tidak tersedia pada browser ini.');
    }
  };

  const handleGPSPrecision = () => {
    if (!navigator.geolocation) {
      setSensorError('Browser tidak mendukung GPS.');
      return;
    }
    setGpsLoading(true);
    setSensorError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        let tzLabel: 'WIB' | 'WITA' | 'WIT' = 'WIB';
        let tzOffsetHours = 7;
        if (lng >= 126.5) {
          tzLabel = 'WIT';
          tzOffsetHours = 9;
        } else if (lng >= 114.5) {
          tzLabel = 'WITA';
          tzOffsetHours = 8;
        }
        onSelectCityCoords({
          id: `gps_${lat.toFixed(4)}_${lng.toFixed(4)}`,
          name: `${city.name.replace(/^GPS · /, '')}`,
          province: `Koordinat GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
          lat,
          lng,
          tzLabel,
          tzOffsetHours,
          kemenagId: city.kemenagId,
        });
        setGpsLoading(false);
      },
      () => {
        setGpsLoading(false);
        setSensorError('Gagal membaca GPS. Pastikan izin lokasi diaktifkan.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const effectiveHeading = heading !== null ? heading : manualOffset;
  // Relative angle of Ka'bah needle from top of phone screen
  const needleRotation = (qibla.bearingDegrees - effectiveHeading + 360) % 360;
  const dialRotation = -effectiveHeading;
  const isAligned = Math.min(needleRotation, 360 - needleRotation) <= 4;

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            Arah Kiblat Akurat
          </h1>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            Perhitungan azimuth trigonometri bola menuju Ka’bah (21.4225° LU, 39.8262° BT) dari {city.name}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleGPSPrecision}
            disabled={gpsLoading}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-700/30 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-100 disabled:opacity-60 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-200 whitespace-nowrap"
          >
            <LocateFixed className="h-4 w-4" />
            <span>{gpsLoading ? 'Mengukur GPS...' : 'Kalibrasi GPS Presisi'}</span>
          </button>

          {needsIOSPermission && (
            <button
              type="button"
              onClick={handleEnableIOSCompass}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 dark:bg-emerald-600 whitespace-nowrap"
            >
              <Compass className="h-4 w-4" />
              <span>Aktifkan Sensor Kompas</span>
            </button>
          )}
        </div>
      </div>

      {sensorError && (
        <p className="text-xs text-amber-700 dark:text-amber-400">{sensorError}</p>
      )}

      <div className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Left: Precision Compass Dial */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-neutral-200 bg-white p-6 sm:p-10 lg:col-span-7 dark:border-neutral-800 dark:bg-[#121B19]">
          <div className="mb-4 text-center">
            <span
              className={`text-xs font-semibold ${
                isAligned
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-neutral-500 dark:text-neutral-400'
              }`}
            >
              {isAligned
                ? 'Menghadap Kiblat Tepat'
                : sensorActive
                  ? 'Putar perangkat hingga ikon Ka’bah sejajar dengan garis atas'
                  : 'Mode Kompas Statis · Putar dial di bawah atau buka di ponsel'}
            </span>
          </div>

          <div className="relative flex h-72 w-72 items-center justify-center sm:h-80 sm:w-80">
            {/* Fixed Top Alignment Marker */}
            <div className="absolute -top-2 left-1/2 z-20 -translate-x-1/2">
              <div
                className={`h-4 w-1 rounded-full transition-colors ${
                  isAligned ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-amber-600 dark:bg-amber-400'
                }`}
              />
            </div>

            {/* Rotating Compass Ring */}
            <svg
              viewBox="0 0 320 320"
              className="h-full w-full transition-transform duration-150 ease-out"
              style={{ transform: `rotate(${dialRotation}deg)` }}
            >
              {/* Outer circle */}
              <circle
                cx="160"
                cy="160"
                r="146"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                className="text-neutral-200 dark:text-neutral-700"
              />
              <circle
                cx="160"
                cy="160"
                r="116"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="4 4"
                className="text-neutral-200 dark:text-neutral-800"
              />

              {/* Degree ticks */}
              {Array.from({ length: 72 }).map((_, i) => {
                const angle = i * 5;
                const isMajor = angle % 30 === 0;
                const r1 = isMajor ? 132 : 139;
                const r2 = 146;
                const rad = ((angle - 90) * Math.PI) / 180;
                return (
                  <line
                    key={angle}
                    x1={160 + r1 * Math.cos(rad)}
                    y1={160 + r1 * Math.sin(rad)}
                    x2={160 + r2 * Math.cos(rad)}
                    y2={160 + r2 * Math.sin(rad)}
                    stroke="currentColor"
                    strokeWidth={isMajor ? '2' : '1'}
                    className={
                      angle === 0
                        ? 'text-red-600 dark:text-red-400'
                        : isMajor
                          ? 'text-neutral-500 dark:text-neutral-400'
                          : 'text-neutral-300 dark:text-neutral-700'
                    }
                  />
                );
              })}

              {/* Cardinal Labels */}
              <text x="160" y="34" textAnchor="middle" className="fill-red-600 dark:fill-red-400 text-xs font-bold">
                U
              </text>
              <text x="290" y="164" textAnchor="middle" className="fill-neutral-500 dark:fill-neutral-400 text-xs font-semibold">
                T
              </text>
              <text x="160" y="295" textAnchor="middle" className="fill-neutral-500 dark:fill-neutral-400 text-xs font-semibold">
                S
              </text>
              <text x="30" y="164" textAnchor="middle" className="fill-neutral-500 dark:fill-neutral-400 text-xs font-semibold">
                B
              </text>

              {/* Qibla Bearing Vector & Ka'bah Icon on Compass Ring */}
              <g transform={`rotate(${qibla.bearingDegrees} 160 160)`}>
                <line
                  x1="160"
                  y1="160"
                  x2="160"
                  y2="46"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  className="text-emerald-700 dark:text-emerald-400"
                />
                <polygon
                  points="160,34 152,52 168,52"
                  className="fill-emerald-700 dark:fill-emerald-400"
                />
                {/* Kaaba symbolic cube */}
                <rect
                  x="148"
                  y="60"
                  width="24"
                  height="24"
                  rx="4"
                  className="fill-neutral-900 dark:fill-neutral-950 stroke-amber-400"
                  strokeWidth="1.5"
                />
                <line x1="149" y1="68" x2="171" y2="68" stroke="#FBBF24" strokeWidth="2" />
              </g>

              {/* Center Hub */}
              <circle cx="160" cy="160" r="8" className="fill-emerald-800 dark:fill-emerald-400" />
              <circle cx="160" cy="160" r="3" className="fill-white dark:fill-neutral-950" />
            </svg>
          </div>

          {!sensorActive && (
            <div className="mt-6 w-full max-w-xs space-y-2">
              <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
                <span>Simulasi Orientasi Ponsel (Utara = 0°)</span>
                <span className="font-mono-tabular font-semibold">{manualOffset}°</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={359}
                  value={manualOffset}
                  onChange={(e) => setManualOffset(Number(e.target.value))}
                  aria-label="Simulasi arah hadap kompas"
                  className="w-full accent-emerald-700"
                />
                <button
                  type="button"
                  onClick={() => setManualOffset(0)}
                  aria-label="Reset orientasi ke Utara"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-100 dark:border-neutral-800 dark:text-neutral-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Exact Coordinate & Guidance Details */}
        <div className="flex flex-col justify-between gap-6 rounded-2xl border border-neutral-200 bg-white p-6 sm:p-7 lg:col-span-5 dark:border-neutral-800 dark:bg-[#121B19]">
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-4 dark:border-neutral-800">
              <div>
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  Sudut Azimuth Kiblat
                </p>
                <div className="mt-1 font-mono-tabular text-3xl font-bold tracking-tight text-emerald-800 dark:text-emerald-400">
                  {qibla.bearingDegrees.toFixed(1)}°
                </div>
                <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                  {qibla.cardinalLabel} dari arah Utara sejati
                </p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Navigation className="h-5 w-5" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-neutral-50 p-3.5 dark:bg-[#0B1110]">
                <div className="text-xs text-neutral-500 dark:text-neutral-400">Jarak ke Ka’bah</div>
                <div className="mt-1 font-mono-tabular text-lg font-semibold text-neutral-900 dark:text-neutral-100">
                  {qibla.distanceKm.toLocaleString('id-ID')} km
                </div>
              </div>
              <div className="rounded-xl bg-neutral-50 p-3.5 dark:bg-[#0B1110]">
                <div className="text-xs text-neutral-500 dark:text-neutral-400">Arah Sensor</div>
                <div className="mt-1 font-mono-tabular text-lg font-semibold text-neutral-900 dark:text-neutral-100">
                  {sensorActive && heading !== null ? `${Math.round(heading)}°` : 'Statis'}
                </div>
              </div>
            </div>

            <div className="space-y-2 border-t border-neutral-100 pt-4 text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
              <div className="flex justify-between gap-2">
                <span>Lokasi Aktif</span>
                <span className="font-medium text-neutral-900 dark:text-neutral-100">{city.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Koordinat</span>
                <span className="font-mono-tabular">
                  {city.lat.toFixed(4)}, {city.lng.toFixed(4)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Koordinat Ka’bah</span>
                <span className="font-mono-tabular">21.4225, 39.8262</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-xs leading-relaxed text-neutral-600 dark:border-neutral-800 dark:bg-[#0B1110] dark:text-neutral-400">
            Letakkan ponsel mendatar dan jauhkan dari benda logam atau magnet agar sensor magnetometer membaca arah Utara sejati dengan stabil.
          </div>
        </div>
      </div>
    </section>
  );
}
