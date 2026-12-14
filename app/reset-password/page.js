'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '../../lib/supabase/client';

export default function ResetPasswordPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');

    if (password.length < 6) {
      setError('የይለፍ ቃል ቢያንስ 6 ፊደል/ቁጥር መሆን አለበት።');
      return;
    }
    if (password !== confirm) {
      setError('ሁለቱ የይለፍ ቃሎች አይመሳሰሉም።');
      return;
    }

    setLoading(true);
    const { error: updateErr } = await supabase.auth.updateUser({ password });
    if (updateErr) {
      setError(updateErr.message || 'የይለፍ ቃሉን መቀየር አልተቻለም። እባክዎ ሊንኩን እንደገና ይጠይቁ።');
      setLoading(false);
      return;
    }

    setMessage('የይለፍ ቃልዎ በትክክል ተቀይሯል! ወደ አፑ በመግባት ላይ...');
    setTimeout(() => router.push('/'), 1500);
  }

  return (
    <div className="min-h-screen bg-[#0F2042] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border-2 border-[#D4AF37]/60 overflow-hidden">
        <div className="bg-[#0F2042] px-6 py-5 text-center border-b-2 border-[#D4AF37]">
          <img
            src="/logo.jpeg"
            alt="ውሉደ ያሬድ ዘ-ጃቴ"
            className="w-16 h-16 mx-auto rounded-full object-cover border-2 border-[#D4AF37] bg-white"
          />
          <h1 className="mt-2 text-xl font-bold text-[#D4AF37]">አዲስ የይለፍ ቃል መቀየሪያ</h1>
        </div>

        <form onSubmit={onSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}
          {message && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
              {message}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">አዲስ የይለፍ ቃል</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="ቢያንስ 6 ፊደል/ቁጥር"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] text-slate-900"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">አዲሱን የይለፍ ቃል ደግመው ያስገቡ</label>
            <input
              type="password"
              required
              minLength={6}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] text-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-[#0F2042] hover:bg-[#162d5c] text-[#D4AF37] font-bold shadow transition disabled:opacity-60"
          >
            {loading ? 'በመቀየር ላይ...' : 'የይለፍ ቃሉን አስቀምጥ'}
          </button>

          <p className="text-center text-xs text-slate-500">
            <Link href="/login" className="text-[#0F2042] font-semibold underline">
              ← ወደ መግቢያ ተመለስ
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
