'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '../../lib/supabase/client';
import BottomNav from '../../components/BottomNav';

const ROLE_LABEL = {
  member: 'አባል',
  teacher: 'መምህር',
  admin: 'አስተዳዳሪ',
  main_admin: 'ዋና አስተዳዳሪ',
};

export default function ProfilePage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [member, setMember] = useState(null);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace('/login');
        return;
      }
      setEmail(user.email || '');
      const { data: m } = await supabase
        .from('members')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (!alive) return;
      if (!m) {
        router.replace('/register');
        return;
      }
      setMember(m);
      setLoading(false);
    }
    load();
    return () => { alive = false; };
  }, [supabase, router]);

  async function signOut() {
    await supabase.auth.signOut();
    router.push('/login');
  }

  if (loading || !member) {
    return (
      <div className="min-h-screen bg-[#0F2042] flex items-center justify-center text-[#D4AF37] font-bold">
        በመጫን ላይ...
      </div>
    );
  }

  const isStaff = ['teacher', 'admin', 'main_admin'].includes(member.role);

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      <header className="bg-[#0F2042] text-white border-b-2 border-[#D4AF37] sticky top-0 z-30">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="px-2.5 py-1 rounded-lg bg-white/10 text-[#D4AF37] font-bold text-sm"
          >
            ←
          </button>
          <h1 className="text-base font-bold text-[#D4AF37]">የእኔ መገለጫ (Profile)</h1>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-5 space-y-4">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="bg-[#0F2042] px-5 py-5 flex items-center gap-4 border-b border-[#D4AF37]/50">
            <img
              src="/logo.jpeg"
              alt="ውሉደ ያሬድ ዘ-ጃቴ"
              className="w-16 h-16 rounded-full object-cover border-2 border-[#D4AF37] bg-white shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-white truncate">{member.full_name}</h2>
              <p className="text-xs text-slate-300 truncate">{email}</p>
              <div className="flex flex-wrap gap-1.5 mt-2">
                <span className="px-2.5 py-0.5 rounded-full bg-[#D4AF37] text-[#0F2042] text-[11px] font-bold">
                  {ROLE_LABEL[member.role] || member.role}
                </span>
                {member.is_ordained && (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/50 text-[11px] font-semibold">
                    ✓ ዲቁና/ክህነት የተረጋገጠ
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="p-5 divide-y divide-slate-100 text-sm">
            {[
              ['የክርስትና ስም', member.christian_name || '—'],
              ['ደብር / ሰፈር', member.parish || '—'],
              ['ስልክ', member.phone || '—'],
              ['የአብነት ትምህርት', member.church_education || '—'],
              ['ዓለማዊ ትምህርት', member.school_level || '—'],
              ['ሥራ', member.employed ? member.work_field || 'አዎ' : 'ተማሪ / አይ'],
              ['ልዩ ተሰጥኦ', member.interests || '—'],
              ['Telegram', member.telegram || '—'],
            ].map(([label, val]) => (
              <div key={label} className="py-2.5 flex justify-between gap-4">
                <span className="text-slate-500 font-medium shrink-0">{label}</span>
                <span className="text-slate-900 font-semibold text-right">{val}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 space-y-2.5">
          {isStaff && (
            <Link
              href="/admin"
              className="block w-full text-center py-2.5 rounded-xl bg-[#0F2042] text-[#D4AF37] font-bold text-sm"
            >
              🛡️ የአስተዳዳሪ ማዕከል ክፈት
            </Link>
          )}
          <button
            type="button"
            onClick={signOut}
            className="w-full py-2.5 rounded-xl border-2 border-red-200 text-red-600 hover:bg-red-50 font-bold text-sm transition"
          >
            ውጣ (Sign Out)
          </button>
        </div>
      </main>

      <BottomNav isStaff={isStaff} />
    </div>
  );
}
