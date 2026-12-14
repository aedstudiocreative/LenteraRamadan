let currentAdzanAudio: HTMLAudioElement | null = null;

/**
 * Plays synthesized harmonic prayer chime via Web Audio API as a reliable fallback.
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

/**
 * Plays the bundled real Muadzin Adzan audio (/audio/adzan.mp3) with Web Audio fallback.
 */
export function playAdzanSound(onEnded?: () => void): void {
  stopAdzanSound();
  try {
    const audio = new Audio('/audio/adzan.mp3');
    currentAdzanAudio = audio;
    audio.onended = () => {
      currentAdzanAudio = null;
      onEnded?.();
    };
    audio.onerror = () => {
      currentAdzanAudio = null;
      playPrayerChime();
      onEnded?.();
    };
    audio.play().catch(() => {
      currentAdzanAudio = null;
      playPrayerChime();
      onEnded?.();
    });
  } catch {
    playPrayerChime();
    onEnded?.();
  }
}

export function stopAdzanSound(): void {
  if (currentAdzanAudio) {
    currentAdzanAudio.pause();
    currentAdzanAudio.currentTime = 0;
    currentAdzanAudio = null;
  }
}
