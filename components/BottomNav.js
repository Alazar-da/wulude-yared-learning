'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function BottomNav({ isStaff = false }) {
  const pathname = usePathname();

  const items = [
    { href: '/', label: 'ዋና ገጽ', icon: '🏠' },
    { href: '/chat', label: 'መወያያ', icon: '💬' },
    { href: '/quizzes', label: 'ፈተና', icon: '📝' },
    { href: '/questions', label: 'ጥያቄ', icon: '❓' },
    { href: '/profile', label: 'መገለጫ', icon: '👤' },
  ];

  if (isStaff) {
    items.push({ href: '/admin', label: 'አስተዳዳሪ', icon: '🛡️' });
  }

  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 bg-[#0F2042] border-t-2 border-[#D4AF37] shadow-lg">
      <div className="max-w-3xl mx-auto flex items-center justify-around px-1 py-1.5">
        {items.map((item) => {
          const active =
            item.href === '/'
              ? pathname === '/'
              : pathname === item.href || pathname?.startsWith(item.href + '/');
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition min-w-[52px] ${
                active
                  ? 'bg-[#D4AF37] text-[#0F2042] font-bold shadow'
                  : 'text-slate-200 hover:text-[#D4AF37]'
              }`}
            >
              <span className="text-lg leading-none">{item.icon}</span>
              <span className="text-[10px] mt-1 leading-none">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
