'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '../../lib/supabase/client';

export default function LoginPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'forgot'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleGoogleLogin() {
    setError('');
    if (typeof window !== 'undefined' && window?.Capacitor) {
      setError('በAndroid አፕ ውስጥ በGoogle መግባት በGoogle ስለሚከለከል፣ እባክዎ ከታች በኢሜይል እና በፓስወርድ ይግቡ (ወይም "የይለፍ ቃል ረሳሁ"ን ይጠቀሙ)።');
      return;
    }
    setLoading(true);
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (oauthError) {
      setError('በGoogle መግባት አልተቻለም። እባክዎ ደግመው ይሞክሩ።');
      setLoading(false);
    }
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    if (mode === 'forgot') {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (resetError) {
        setError(resetError.message || 'የማስተካከያ ሊንክ መላክ አልተቻለም።');
      } else {
        setMessage('የፓስወርድ መቀየሪያ ሊንክ ወደ ኢሜይልዎ ተልኳል። እባክዎ ኢሜይልዎን (Inbox/Spam) ይክፈቱ።');
      }
      setLoading(false);
      return;
    }

    if (mode === 'signup') {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (signUpError) {
        setError(signUpError.message || 'መመዝገብ አልተቻለም።');
        setLoading(false);
        return;
      }
      if (data?.session) {
        router.push('/register');
        return;
      }
      setMessage('የማረጋገጫ ሊንክ ወደ ኢሜይልዎ ተልኳል። እባክዎ ኢሜይልዎን ያረጋግጡ።');
      setLoading(false);
      return;
    }

    const { data, error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (authError) {
      setError('ኢሜይል ወይም የይለፍ ቃል ትክክል አይደለም። (ከረሱት ከታች "የይለፍ ቃል ረሳሁ?" የሚለውን ይጫኑ)');
      setLoading(false);
      return;
    }

    const { data: member } = await supabase
      .from('members')
      .select('status')
      .eq('id', data.user.id)
      .maybeSingle();

    if (!member) {
      router.push('/register');
    } else if (member.status === 'pending') {
      router.push('/pending');
    } else if (member.status === 'rejected') {
      setError('የአባልነት ጥያቄዎ ውድቅ ተደርጓል። እባክዎ አስተዳዳሪን ያነጋግሩ።');
      setLoading(false);
    } else {
      router.push('/');
    }
  }

  return (
    <div className="min-h-screen bg-[#0F2042] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border-2 border-[#D4AF37]/60 overflow-hidden">
        <div className="bg-[#0F2042] px-6 py-6 text-center border-b-2 border-[#D4AF37]">
          <img
            src="/logo.jpeg"
            alt="ውሉደ ያሬድ ዘ-ጃቴ"
            className="w-20 h-20 mx-auto rounded-full object-cover border-2 border-[#D4AF37] shadow-md bg-white"
          />
          <h1 className="mt-3 text-2xl font-bold text-[#D4AF37]">ውሉደ ያሬድ ዘ-ጃቴ</h1>
          <p className="mt-1 text-xs text-slate-200">
            የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል ዲያቆናት ማኅበር
          </p>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); setMessage(''); }}
              className={`py-2 text-sm font-semibold rounded-lg transition ${
                mode === 'login' || mode === 'forgot' ? 'bg-[#0F2042] text-[#D4AF37] shadow' : 'text-slate-600'
              }`}
            >
              ግባ (Sign In)
            </button>
            <button
              type="button"
              onClick={() => { setMode('signup'); setError(''); setMessage(''); }}
              className={`py-2 text-sm font-semibold rounded-lg transition ${
                mode === 'signup' ? 'bg-[#0F2042] text-[#D4AF37] shadow' : 'text-slate-600'
              }`}
            >
              አዲስ አካውንት (Sign Up)
            </button>
          </div>

          {mode !== 'forgot' && (
            <>
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full flex items-center justify-center gap-3 py-2.5 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm shadow-sm transition disabled:opacity-60"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#EA4335" d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.2 8.9 5 12 5z"/>
                  <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"/>
                  <path fill="#FBBC05" d="M5.3 14.8c-.2-.8-.4-1.8-.4-2.8s.2-2 .4-2.8L1.6 6.4C.6 8.1 0 10 0 12s.6 3.9 1.6 5.6l3.7-2.8z"/>
                  <path fill="#34A853" d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.8C3.5 20.4 7.4 23 12 23z"/>
                </svg>
                በGoogle ይቀጥሉ (በብራውዘር)
              </button>

              <div className="relative flex items-center">
                <div className="flex-grow border-t border-slate-200" />
                <span className="mx-3 text-xs text-slate-400">ወይም በኢሜይል</span>
                <div className="flex-grow border-t border-slate-200" />
              </div>
            </>
          )}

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

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">ኢሜይል</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] text-slate-900"
              />
            </div>

            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-sm font-medium text-slate-700">የይለፍ ቃል</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => { setMode('forgot'); setError(''); setMessage(''); }}
                      className="text-xs font-semibold text-[#0F2042] underline"
                    >
                      የይለፍ ቃል ረሳሁ?
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] text-slate-900"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#0F2042] hover:bg-[#162d5c] text-[#D4AF37] font-bold shadow transition disabled:opacity-60"
            >
              {loading
                ? 'በመጠበቅ ላይ...'
                : mode === 'forgot'
                ? 'የመቀየሪያ ሊንክ ላክ'
                : mode === 'login'
                ? 'ግባ'
                : 'አካውንት ፍጠር'}
            </button>

            {mode === 'forgot' && (
              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); setMessage(''); }}
                className="w-full text-center text-xs font-semibold text-slate-600 underline"
              >
                ← ወደ መግቢያ ተመለስ
              </button>
            )}
          </form>

          <p className="text-center text-xs text-slate-500">
            አዲስ አባል ነዎት?{' '}
            <Link href="/register" className="text-[#0F2042] font-semibold underline">
              የአባልነት ቅጽ ይሙሉ
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
