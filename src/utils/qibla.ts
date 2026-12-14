export const KAABA_COORDS = {
  lat: 21.422487,
  lng: 39.826206,
};

export interface QiblaInfo {
  bearingDegrees: number;
  distanceKm: number;
  cardinalLabel: string;
}

/**
 * Computes exact Great-Circle Bearing (Azimuth) from (lat, lng) to Ka'bah in degrees [0, 360)
 * and Haversine distance in kilometers.
 */
export function calculateQibla(lat: number, lng: number): QiblaInfo {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;

  const phi1 = toRad(lat);
  const phi2 = toRad(KAABA_COORDS.lat);
  const deltaLambda = toRad(KAABA_COORDS.lng - lng);

  const y = Math.sin(deltaLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLambda);

  const rawBearing = toDeg(Math.atan2(y, x));
  const bearingDegrees = ((rawBearing % 360) + 360) % 360;

  // Haversine distance
  const R = 6371;
  const dPhi = phi2 - phi1;
  const a =
    Math.sin(dPhi / 2) * Math.sin(dPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distanceKm = Math.round(R * c);

  const dirs = [
    'Utara',
    'Timur Laut',
    'Timur',
    'Tenggara',
    'Selatan',
    'Barat Daya',
    'Barat',
    'Barat Laut',
  ];
  const idx = Math.round(bearingDegrees / 45) % 8;

  return {
    bearingDegrees,
    distanceKm,
    cardinalLabel: dirs[idx],
  };
}
