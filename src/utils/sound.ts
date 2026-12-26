export interface MuadzinOption {
  id: string;
  name: string;
  origin: string;
  url: string;
}

export const MUADZIN_OPTIONS: MuadzinOption[] = [
  {
    id: 'makkah',
    name: 'Masjidil Haram (Makkah)',
    origin: 'Arab Saudi',
    url: 'https://www.islamcan.com/audio/adhan/azan1.mp3',
  },
  {
    id: 'madinah',
    name: 'Masjid Nabawi (Madinah)',
    origin: 'Arab Saudi',
    url: 'https://www.islamcan.com/audio/adhan/azan2.mp3',
  },
  {
    id: 'alafasy',
    name: 'Syaikh Misyari Rasyid Al-Afasy',
    origin: 'Kuwait',
    url: 'https://www.islamcan.com/audio/adhan/azan3.mp3',
  },
  {
    id: 'alaqsa',
    name: 'Masjidil Aqsa / Al-Quds',
    origin: 'Palestina',
    url: 'https://cdn.aladhan.com/audio/adhans/a2.mp3',
  },
  {
    id: 'mesir',
    name: 'Gaya Qori Mesir (Al-Azhar)',
    origin: 'Mesir',
    url: 'https://cdn.aladhan.com/audio/adhans/a7.mp3',
  },
];

export const DEFAULT_MUADZIN_ID = 'makkah';

export function getMuadzinUrl(muadzinId?: string): string {
  const chosen = MUADZIN_OPTIONS.find((m) => m.id === muadzinId) || MUADZIN_OPTIONS[0];
  return chosen.url;
}

let currentAdzanAudio: HTMLAudioElement | null = null;

/**
 * Plays synthesized harmonic prayer chime via Web Audio API as a final fallback.
 */
export function playPrayerChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [293.66, 369.99, 392.0, 440.0, 587.33];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.24;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.15);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 1.2);
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 2700);
  } catch {
    // Audio playback blocked or unavailable
  }
}

function playOfflineNotifClip(onEnded?: () => void): void {
  try {
    const fallbackAudio = new Audio(`${import.meta.env.BASE_URL}audio/adzan_notif.ogg`);
    currentAdzanAudio = fallbackAudio;
    fallbackAudio.onended = () => {
      currentAdzanAudio = null;
      onEnded?.();
    };
    fallbackAudio.onerror = () => {
      currentAdzanAudio = null;
      playPrayerChime();
      onEnded?.();
    };
    fallbackAudio.play().catch(() => {
      currentAdzanAudio = null;
      playPrayerChime();
      onEnded?.();
    });
  } catch {
    playPrayerChime();
    onEnded?.();
  }
}

/**
 * Streams the selected Muadzin's full Adzan from CDN (keeping APK & ZIP lightweight),
 * automatically falling back to the 91 KB offline Takbir clip (/audio/adzan_notif.ogg) if offline.
 */
export function playAdzanSound(muadzinId?: string, onEnded?: () => void): void {
  stopAdzanSound();
  const chosen = MUADZIN_OPTIONS.find((m) => m.id === muadzinId) || MUADZIN_OPTIONS[0];

  try {
    const audio = new Audio(chosen.url);
    currentAdzanAudio = audio;
    audio.onended = () => {
      currentAdzanAudio = null;
      onEnded?.();
    };
    audio.onerror = () => {
      currentAdzanAudio = null;
      playOfflineNotifClip(onEnded);
    };
    audio.play().catch(() => {
      currentAdzanAudio = null;
      playOfflineNotifClip(onEnded);
    });
  } catch {
    playOfflineNotifClip(onEnded);
  }
}

export function stopAdzanSound(): void {
  if (currentAdzanAudio) {
    currentAdzanAudio.pause();
    currentAdzanAudio.currentTime = 0;
    currentAdzanAudio = null;
  }
}
