'use client';
import { useRouter } from 'next/navigation';

export default function PageHeader({ title, subtitle, fallbackHref = '/', right = null }) {
  const router = useRouter();

  function handleBack() {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackHref);
    }
  }

  return (
    <header className="sticky top-0 z-30 bg-[#0F2042] text-white border-b-2 border-[#D4AF37] shadow-sm">
      <div className="max-w-3xl mx-auto px-3 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={handleBack}
            aria-label="ወደ ኋላ ተመለስ"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 flex items-center justify-center text-[#D4AF37] font-bold text-lg transition shrink-0"
          >
            ←
          </button>
          <div className="min-w-0">
            <h1 className="text-base font-bold text-[#D4AF37] truncate">{title}</h1>
            {subtitle && (
              <p className="text-[11px] text-slate-300 truncate">{subtitle}</p>
            )}
          </div>
        </div>
        {right && <div className="shrink-0">{right}</div>}
      </div>
    </header>
  );
}
