'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../lib/api/client';

// Google sign-in comes back here with #access_token=... (read by the API client).
export default function AuthCallback() {
  const router = useRouter();
  const [msg, setMsg] = useState('በመግባት ላይ...');

  useEffect(() => {
    const hash = window.location.hash;
    if (new URLSearchParams(hash.slice(1)).get('error')) {
      router.replace('/login?error=auth_failed');
      return;
    }
    const api = createClient();
    let done = false;
    const go = async (session) => {
      if (!session || done) return;
      done = true;
      const { data: member } = await api.from('members').select('id').eq('id', session.user.id).maybeSingle();
      router.replace(member ? '/' : '/register');
    };
    const { data: sub } = api.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN') go(session);
    });
    const t = setTimeout(async () => {
      const { data } = await api.auth.getSession();
      if (data.session) go(data.session);
      else setMsg('መግባት አልተቻለም።');
    }, 4000);
    return () => {
      sub.subscription.unsubscribe();
      clearTimeout(t);
    };
  }, [router]);

  return <p style={{ padding: 32, textAlign: 'center' }}>{msg}</p>;
}
