'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/api/client';

// Members sign in with Google (Gmail), fill in the membership form and wait for an
// admin's approval. The admin signs in with the username and password set in the
// server's .env (ADMIN_USERNAME, ADMIN_PASSWORD).
export default function LoginPage() {
  const api = useMemo(() => createClient(), []);
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.auth.getSession().then(({ data }) => data.session && router.replace('/'));
    if (new URLSearchParams(window.location.search).get('error'))
      setError('በGmail መግባት አልተቻለም። እባክዎ ደግመው ይሞክሩ።');
  }, [api, router]);

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) return setError('የተጠቃሚ ስም እና የይለፍ ቃል ያስገቡ።');
    setLoading(true);
    const { error: err } = await api.auth.signInAdmin({ username: username.trim(), password });
    if (err) {
      setLoading(false);
      return setError(err.message || 'መግባት አልተቻለም።');
    }
    router.replace('/admin');
  }

  const field = 'w-full px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] text-sm';
  return (
    <div
      className="min-h-screen flex items-center justify-center p-4 bg-[#0F2042]"
      style={{ backgroundImage: "url('/brand/pattern-gold.jpg')", backgroundSize: '320px', backgroundRepeat: 'repeat' }}
    >
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border-2 border-[#D4AF37] overflow-hidden">
        <div className="bg-[#0F2042] px-6 py-6 text-center border-b-2 border-[#D4AF37]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/badge.png" alt="ውሉደ ያሬድ ዘ-ጃቴ" className="w-32 h-32 mx-auto" />
          <h1 className="mt-3 text-xl font-bold text-[#D4AF37]">ውሉደ ያሬድ ዘ-ጃቴ</h1>
          <p className="mt-1 text-xs text-slate-200">የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል ዲያቆናት ማኅበር</p>
        </div>
        <form onSubmit={onSubmit} className="p-6 space-y-4">
          {error && <div className="p-3 rounded-xl bg-red-50 text-red-700 text-sm border border-red-200">{error}</div>}
          <button
            type="button"
            onClick={() => api.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/auth/callback` } })}
            className="w-full py-3 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800 hover:bg-slate-50"
          >
            G&nbsp;&nbsp; በGmail ይግቡ / ይመዝገቡ
          </button>
          <p className="text-xs text-slate-500 text-center">አዲስ አባል፡ ከገቡ በኋላ የአባልነት ቅጹን ይሞላሉ፤ አስተዳዳሪው ሲያጸድቅ መጠቀም ይጀምራሉ።</p>
          <button type="button" onClick={() => setShowAdmin((v) => !v)} className="block mx-auto text-xs font-bold text-[#0F2042] underline">
            {showAdmin ? '▲ የአስተዳዳሪ መግቢያን ዝጋ' : '🔐 የአስተዳዳሪ መግቢያ'}
          </button>
          {showAdmin && (<>
          <label className="block text-sm font-semibold text-slate-700">
            የተጠቃሚ ስም (Username)
            <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" className={`${field} mt-1`} />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            የይለፍ ቃል (Password)
            <div className="relative mt-1">
              <input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" className={`${field} pr-16`} />
              <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">
                {show ? 'ደብቅ' : 'አሳይ'}
              </button>
            </div>
          </label>
          <button disabled={loading} className="w-full py-3 rounded-xl bg-[#0F2042] text-[#D4AF37] font-bold disabled:opacity-60">
            {loading ? 'በመግባት ላይ...' : '🔐 ግባ'}
          </button>
          </>)}
        </form>
      </div>
    </div>
  );
}
