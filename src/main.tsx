import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Clean up legacy prayer cache keys from older versions so fresh Kemenag schedules take effect
try {
  const keysToRemove: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (
      k &&
      (k.startsWith('lentera_prayer_daily_v1_') ||
        k.startsWith('lentera_prayer_daily_v2_') ||
        k.startsWith('lentera_prayer_month_v1_') ||
        k.startsWith('lentera_prayer_month_v2_'))
    ) {
      keysToRemove.push(k);
    }
  }
  keysToRemove.forEach((k) => localStorage.removeItem(k));
} catch {
  // Ignore storage access errors
}

if ('serviceWorker' in navigator) {
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing) return;
    if (sessionStorage.getItem('lentera_sw_reloaded') === 'v10') return;
    refreshing = true;
    sessionStorage.setItem('lentera_sw_reloaded', 'v10');
    window.location.reload();
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' })
      .then((reg) => {
        reg.update().catch(() => {});
      })
      .catch(() => {});
  });
}

createRoot(document.getElementById('root')!).render(<App />);
