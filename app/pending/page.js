'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';

export default function PendingPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [status, setStatus] = useState('pending');

  async function check() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.replace('/login');
    const { data: m } = await supabase.from('members').select('status').eq('id', user.id).maybeSingle();
    if (!m) return router.replace('/register');
    if (m.status === 'approved') return router.replace('/');
    setStatus(m.status);
  }

  useEffect(() => { check(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function logout() {
    await supabase.auth.signOut();
    router.replace('/login');
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-amber-50 p-4">
      <div className="w-full max-w-sm bg-white rounded-xl shadow p-6 text-center space-y-4">
        <h1 className="text-xl font-bold text-amber-900">ውሉደ ያሬድ</h1>
        {status === 'rejected' ? (
          <p className="text-red-600">ምዝገባዎ አልተፈቀደም። እባክዎ ማህበሩን ያነጋግሩ።</p>
        ) : (
          <p className="text-gray-700">ምዝገባዎ ለማጽደቅ በመጠባበቅ ላይ ነው።</p>
        )}
        <button onClick={check} className="w-full bg-amber-800 text-white rounded-lg p-3">ሁኔታውን አድስ</button>
        <button onClick={logout} className="w-full border rounded-lg p-3">ውጣ</button>
      </div>
    </main>
  );
}
