'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';

export default function OfflineInit() {
  const [offline, setOffline] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (typeof window === 'undefined') return;

    setOffline(!window.navigator.onLine);
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);

    if ('serviceWorker' in window.navigator) {
      window.navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const capApp = window?.Capacitor?.Plugins?.App;
    if (!capApp || typeof capApp.addListener !== 'function') return;

    let handle = null;
    (async () => {
      try {
        handle = await capApp.addListener('backButton', ({ canGoBack }) => {
          if (pathname === '/') {
            capApp.exitApp?.();
          } else if (canGoBack || window.history.length > 1) {
            router.back();
          } else {
            router.push('/');
          }
        });
      } catch {
        // ignore on web
      }
    })();

    return () => {
      try {
        handle?.remove?.();
      } catch {
        // ignore
      }
    };
  }, [pathname, router]);

  if (!offline) return null;

  return (
    <div className="bg-amber-500 text-[#0F2042] text-xs font-bold text-center py-1.5 px-3 sticky top-0 z-50 shadow">
      📡 ከኢንተርኔት ውጪ ነዎት (Offline) — የተቀመጡ መረጃዎችን መጠቀም ይችላሉ
    </div>
  );
}
