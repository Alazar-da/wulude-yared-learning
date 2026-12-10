'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';

export default function LoginPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);

    const { data, error: signErr } = await supabase.auth.signInWithPassword({ email, password });
    if (signErr) {
      setError('ኢሜይል ወይም የይለፍ ቃል ትክክል አይደለም።');
      setLoading(false);
      return;
    }

    const { data: member } = await supabase
      .from('members')
      .select('status')
      .eq('id', data.user.id)
      .maybeSingle();

    if (!member) router.replace('/register');
    else if (member.status !== 'approved') router.replace('/pending');
    else router.replace('/');
  }

  async function loginWithGoogle() {
    setError('');
    const { error: gErr } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (gErr) setError('በ Google መግባት አልተቻለም።');
  }

  return (
    <main className="min-h-screen bg-[#F4F6FA] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg overflow-hidden border border-[#D4AF37]/30">
        <div className="bg-[#0F2042] text-center py-7 px-4 border-b-4 border-[#D4AF37]">
          <img
            src="/logo.png"
            alt="ውሉደ ያሬድ"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
            className="w-20 h-20 mx-auto mb-3 rounded-full object-cover border-2 border-[#D4AF37] bg-[#0B1730]"
          />
          <h1 className="text-2xl font-bold text-[#D4AF37] tracking-wide">ውሉደ ያሬድ</h1>
          <p className="text-xs text-slate-300 mt-1">በኤጃቲ ቅድስት ኪዳነ ምሕረት ቤተክርስቲያን</p>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl text-sm font-semibold">
            <span className="bg-[#0F2042] text-[#D4AF37] text-center py-2 rounded-lg">
              ግባ (Sign In)
            </span>
            <Link href="/register" className="text-slate-600 hover:text-[#0F2042] text-center py-2 rounded-lg">
              ተመዝገብ (Sign Up)
            </Link>
          </div>

          <button
            type="button"
            onClick={loginWithGoogle}
            className="w-full flex items-center justify-center gap-2 border border-slate-300 hover:bg-slate-50 rounded-xl py-2.5 text-sm font-semibold text-slate-800 transition"
          >
            <span>G</span>
            <span>በ Google ቀጥታ ግባ (Continue with Google)</span>
          </button>

          <div className="flex items-center gap-3 text-xs text-slate-400">
            <div className="flex-1 h-px bg-slate-200" />
            <span>ወይም በኢሜይል</span>
            <div className="flex-1 h-px bg-slate-200" />
          </div>

          <form onSubmit={onSubmit} className="space-y-3">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ኢሜይል"
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0F2042]"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="የይለፍ ቃል"
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0F2042]"
            />
            {error && <p className="text-red-600 text-xs">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#0F2042] hover:bg-[#162D5C] text-[#D4AF37] font-bold rounded-xl py-3 text-sm transition disabled:opacity-50"
            >
              {loading ? 'በመግባት ላይ...' : 'ግባ'}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
