'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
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

    const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });
    if (authError) {
      setError('ኢሜይል ወይም የይለፍ ቃል ትክክል አይደለም።');
      setLoading(false);
      return;
    }

    const { data: member } = await supabase
      .from('members')
      .select('status, role')
      .eq('id', data.user.id)
      .maybeSingle();

    if (!member) return router.replace('/register');
    if (member.status === 'pending') return router.replace('/pending');
    if (member.status === 'rejected') {
      await supabase.auth.signOut();
      setError('ምዝገባዎ አልተፈቀደም። እባክዎ ወደ ማህበሩ ያነጋግሩ።');
      setLoading(false);
      return;
    }
    router.replace(member.role === 'main_admin' ? '/admin/members' : '/');
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-amber-50 p-4">
      <form onSubmit={onSubmit} className="w-full max-w-sm bg-white rounded-xl shadow p-6 space-y-4">
        <h1 className="text-2xl font-bold text-center text-amber-900">ውሉደ ያሬድ</h1>
        <p className="text-center text-gray-600">ይግቡ</p>

        <input type="email" required placeholder="ኢሜይል" value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full border rounded-lg p-3" />
        <input type="password" required placeholder="የይለፍ ቃል" value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full border rounded-lg p-3" />

        {error && <p className="text-red-600 text-sm">{error}</p>}

        <button disabled={loading}
          className="w-full bg-amber-800 text-white rounded-lg p-3 font-semibold disabled:opacity-50">
          {loading ? 'በመግባት ላይ...' : 'ግባ'}
        </button>

        <p className="text-center text-sm">
          አካውንት የለዎትም? <Link href="/register" className="text-amber-800 underline">ይመዝገቡ</Link>
        </p>
      </form>
    </main>
  );
}
