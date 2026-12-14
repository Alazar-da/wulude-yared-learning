'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../lib/supabase/client';
import { formatEthiopianDate } from '../../../lib/ethiopianDate';
import PageHeader from '../../../components/PageHeader';
import BottomNav from '../../../components/BottomNav';

function MemberAvatar({ path, name }) {
  const supabase = useMemo(() => createClient(), []);
  const [url, setUrl] = useState('');

  useEffect(() => {
    let active = true;
    if (!path) return;
    (async () => {
      const { data } = await supabase.storage.from('media').createSignedUrl(path, 3600);
      if (data?.signedUrl && active) setUrl(data.signedUrl);
    })();
    return () => {
      active = false;
    };
  }, [path, supabase]);

  if (url) {
    return (
      <img
        src={url}
        alt={name || 'Member'}
        className="w-12 h-12 rounded-full object-cover border-2 border-[#D4AF37] shrink-0"
      />
    );
  }
  return (
    <div className="w-12 h-12 rounded-full bg-[#0F2042] text-[#D4AF37] flex items-center justify-center font-bold text-lg border-2 border-[#D4AF37] shrink-0">
      {(name || 'አ').charAt(0)}
    </div>
  );
}

export default function AdminMembersPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [me, setMe] = useState(null);
  const [members, setMembers] = useState([]);
  const [tab, setTab] = useState('pending');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function loadMembers() {
    setLoading(true);
    const { data, error } = await supabase
      .from('members')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) setErr(error.message);
    if (data) setMembers(data);
    setLoading(false);
  }

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace('/login');
        return;
      }
      const { data: m } = await supabase
        .from('members')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (!m || !['admin', 'main_admin', 'staff'].includes(m.role)) {
        router.replace('/');
        return;
      }
      setMe(m);
      await loadMembers();
    })();
  }, [supabase, router]);

  async function updateMember(id, patch) {
    setErr('');
    setMsg('');
    if (patch.status === 'rejected') {
      if (!confirm('ይህን አባል ውድቅ ለማድረግ (ለጊዜው ለማገድ) እርግጠኛ ነዎት?')) return;
    }
    const { error } = await supabase.from('members').update(patch).eq('id', id);
    if (error) {
      setErr(error.message || 'ማዘመን አልተቻለም (main_admin ፈቃድ ሊያስፈልግ ይችላል)።');
      return;
    }
    setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
    setMsg('የአባሉ ሁኔታ ተዘምኗል!');
  }

  const filtered = useMemo(() => {
    return members.filter((m) => {
      if (tab !== 'all' && m.status !== tab) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        (m.full_name || '').toLowerCase().includes(q) ||
        (m.email || '').toLowerCase().includes(q) ||
        (m.phone || '').toLowerCase().includes(q) ||
        (m.telegram || '').toLowerCase().includes(q)
      );
    });
  }, [members, tab, search]);

  const pendingCount = members.filter((m) => m.status === 'pending').length;

  return (
    <div className="min-h-screen bg-[#f6f4ee] pb-24">
      <PageHeader
        title="የአባላት ማጽደቂያ እና አስተዳደር"
        subtitle={`ጠቅላላ ${members.length} • ማጽደቂያ የሚጠብቁ ${pendingCount}`}
        fallbackHref="/admin"
      />

      <main className="max-w-3xl mx-auto p-4 space-y-4">
        {msg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
            ✅ {msg}
          </div>
        )}
        {err && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
            ⚠️ {err}
          </div>
        )}

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="በስም፣ በኢሜይል፣ በስልክ ወይም በቴሌግራም ይፈልጉ..."
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
        />

        <div className="flex gap-2 overflow-x-auto pb-1">
          {[
            { key: 'pending', label: `⏳ የሚጠብቁ (${pendingCount})` },
            { key: 'approved', label: '✅ የጸደቁ' },
            { key: 'rejected', label: '🚫 የታገዱ/ውድቅ' },
            { key: 'all', label: 'ሁሉም' },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border ${
                tab === t.key
                  ? 'bg-[#0F2042] text-[#D4AF37] border-[#0F2042]'
                  : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl p-6 text-center text-sm text-slate-500">
            በመጫን ላይ...
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl p-6 text-center text-sm text-slate-500">
            በዚህ ክፍል ምንም አባል የለም።
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((m) => {
              const isExpanded = expandedId === m.id;
              return (
                <div
                  key={m.id}
                  className="bg-white rounded-2xl border border-[#D4AF37]/40 p-4 shadow-sm space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <MemberAvatar path={m.avatar_path} name={m.full_name} />
                    <div className="flex-1 min-w-0">
                      <h3 className="text-base font-bold text-[#0F2042] truncate">
                        {m.full_name || 'ስም አልተገለጸም'}
                      </h3>
                      <p className="text-xs text-slate-600 truncate">
                        📧 {m.email || 'ኢሜይል የለም'}
                      </p>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-600 mt-1">
                        <span>📞 {m.phone || '—'}</span>
                        {m.telegram && <span>✈️ {m.telegram}</span>}
                        {m.age != null && <span>🎂 ዕድሜ፡ {m.age}</span>}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : m.id)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-300 text-xs font-bold text-[#0F2042] shrink-0"
                    >
                      {isExpanded ? '▲ ዝጋ' : '▼ ዝርዝር (More)'}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div><span className="text-slate-500">የክርስትና ስም:</span> <b>{m.christian_name || '—'}</b></div>
                        <div><span className="text-slate-500">ደብር:</span> <b>{m.parish || '—'}</b></div>
                        <div><span className="text-slate-500">ሰፈር:</span> <b>{m.sefer || '—'}</b></div>
                        <div><span className="text-slate-500">ዲቁና/ክህነት:</span> <b>{m.is_ordained ? 'አዎ' : 'የለም'}</b></div>
                        <div>
                          <span className="text-slate-500">ሁኔታ:</span>{' '}
                          <b>
                            {m.status_type === 'worker' || m.employed
                              ? `ሠራተኛ (${m.work_field || '—'})`
                              : `ተማሪ (${m.school_level || '—'})`}
                          </b>
                        </div>
                        <div><span className="text-slate-500">ልዩ ተሰጥኦ:</span> <b>{m.talent || m.interests || '—'}</b></div>
                        <div><span className="text-slate-500">የአብነት ቤት:</span> <b>{m.abinet_school || '—'}</b></div>
                        <div><span className="text-slate-500">የተመዘገበበት ቀን:</span> <b>{formatEthiopianDate(m.created_at, false)}</b></div>
                      </div>

                      {/* የጸደቀ አባልን በስህተት እንዳይነካ ውድቅ/ማገጃ በዝርዝር ውስጥ ብቻ */}
                      {m.status === 'approved' && m.id !== me?.id && (
                        <div className="pt-2 border-t border-slate-200 flex justify-end">
                          <button
                            type="button"
                            onClick={() => updateMember(m.id, { status: 'rejected' })}
                            className="px-3 py-1.5 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs font-bold"
                          >
                            🚫 ለጊዜው አግድ / ውድቅ አድርግ
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div className="flex gap-2">
                      {m.status !== 'approved' ? (
                        <button
                          type="button"
                          onClick={() => updateMember(m.id, { status: 'approved' })}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow"
                        >
                          ✅ {m.status === 'rejected' ? 'መልሰህ አጽድቅ' : 'አጽድቅ'}
                        </button>
                      ) : (
                        <span className="px-3 py-1 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200">
                          ✅ የጸደቀ አባል
                        </span>
                      )}

                      {m.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => updateMember(m.id, { status: 'rejected' })}
                          className="px-3.5 py-1.5 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs font-bold"
                        >
                          ❌ ውድቅ
                        </button>
                      )}
                    </div>

                    {me?.role === 'main_admin' && m.id !== me.id && (
                      <select
                        value={m.role || 'member'}
                        onChange={(e) => updateMember(m.id, { role: e.target.value })}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs bg-white font-semibold"
                      >
                        <option value="member">አባል (Member)</option>
                        <option value="teacher">መምህር (Teacher)</option>
                        <option value="staff">ስታፍ (Staff)</option>
                        <option value="admin">አድሚን (Admin)</option>
                      </select>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <BottomNav isStaff={true} />
    </div>
  );
}
