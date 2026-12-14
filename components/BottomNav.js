'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { enableSundayAlarms, isAlarmEnabled } from '../lib/alarms';

export default function BottomNav({ isStaff = false }) {
  const pathname = usePathname();
  const router = useRouter();

  // Auto-enable Sunday alarms silently for all users
  useEffect(() => {
    if (!isAlarmEnabled()) {
      enableSundayAlarms().catch(() => {});
    }
  }, []);

  // Handle Android hardware Back button (navigate back instead of exiting)
  useEffect(() => {
    const capApp = typeof window !== 'undefined' ? window?.Capacitor?.Plugins?.App : null;
    if (!capApp) return;

    let listenerHandle = null;
    const setup = async () => {
      listenerHandle = await capApp.addListener('backButton', ({ canGoBack }) => {
        if (pathname !== '/' && (canGoBack || window.history.length > 1)) {
          router.back();
        } else if (pathname !== '/') {
          router.push('/');
        } else {
          capApp.minimizeApp?.();
        }
      });
    };
    setup().catch(() => {});

    return () => {
      listenerHandle?.remove?.();
    };
  }, [pathname, router]);

  const items = [
    { href: '/', label: 'ዋና ገጽ', icon: '🏠' },
    { href: '/questions', label: 'ጥያቄና መልስ', icon: '💬' },
    { href: '/quizzes', label: 'ፈተናዎች', icon: '📝' },
    { href: '/profile', label: 'መገለጫ', icon: '👤' },
  ];

  if (isStaff) {
    items.push({ href: '/admin', label: 'አስተዳዳሪ', icon: '🛡️' });
  }

  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 bg-[#0F2042]/95 backdrop-blur-md border-t-2 border-[#D4AF37]/70 shadow-2xl">
      <div className="max-w-4xl mx-auto flex items-center justify-around py-1.5 px-2">
        {items.map((item) => {
          const active =
            item.href === '/'
              ? pathname === '/'
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center px-2.5 py-1 rounded-xl transition-all ${
                active
                  ? 'text-[#D4AF37] bg-white/10 scale-105 font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <span className="text-base leading-none">{item.icon}</span>
              <span className="text-[11px] mt-1 leading-tight">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
