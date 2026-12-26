'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../lib/api/client';
import { formatEthiopianDate } from '../../../lib/ethiopianDate';
import PageHeader from '../../../components/PageHeader';
import BottomNav from '../../../components/BottomNav';

function MemberAvatar({ path, name }) {
  const api = useMemo(() => createClient(), []);
  const [url, setUrl] = useState('');

  useEffect(() => {
    let active = true;
    if (!path) return;
    (async () => {
      const { data } = await api.storage.from('media').createSignedUrl(path, 3600);
      if (data?.signedUrl && active) setUrl(data.signedUrl);
    })();
    return () => {
      active = false;
    };
  }, [path, api]);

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

const TITLES = [
  { value: '', label: '— ማዕረግ የለም —' },
  { value: 'ዲ/ን', label: 'ዲ/ን (ዲያቆን)' },
  { value: 'ቀ/ስ', label: 'ቀ/ስ (ቀሲስ)' },
  { value: 'መ/ር', label: 'መ/ር (መምህር)' },
  { value: 'other', label: 'ሌላ (ይጻፉ)…' },
];

// አዲስ አባል በፍጥነት መመዝገቢያ: ማዕረግ፣ ስም፣ ስልክ (አባሉ የአፕ አካውንት አይኖረውም)
function AddMemberForm({ api, me, onAdded }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [other, setOther] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function submit(e) {
    e.preventDefault();
    setErr('');
    const t = title === 'other' ? other.trim() : title;
    if (title === 'other' && !t) return setErr('ማዕረጉን ይጻፉ።');
    if (!name.trim() || !phone.trim()) return setErr('ስም እና ስልክ ቁጥር ግዴታ ናቸው።');
    setBusy(true);
    const { data, error } = await api
      .from('members')
      .insert({
        title: t || null,
        full_name: name.trim(),
        phone: phone.trim(),
        parish: 'የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል',
        is_ordained: ['ዲ/ን', 'ቀ/ስ'].includes(t),
        status: 'approved',
        role: 'member',
        added_by: me.id,
        data_consent_at: new Date().toISOString(),
      })
      .select('*')
      .single();
    setBusy(false);
    if (error) return setErr(error.message || 'መመዝገብ አልተቻለም።');
    onAdded(data);
    setTitle('');
    setOther('');
    setName('');
    setPhone('');
  }

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="w-full py-2.5 rounded-xl bg-[#0F2042] text-[#D4AF37] font-bold text-sm">
        ➕ አዲስ አባል መዝግብ
      </button>
    );
  const field = 'w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm';
  return (
    <form onSubmit={submit} className="bg-white rounded-2xl border-2 border-[#D4AF37]/60 p-4 space-y-3">
      <p className="text-xs text-slate-500">እዚህ የሚመዘገብ አባል የአፕ አካውንት የለውም፤ በመገኘት መዝገብ ውስጥ ይካተታል።</p>
      {err && <div className="p-2 rounded-lg bg-red-50 text-red-700 text-sm">{err}</div>}
      <label className="block text-xs font-bold text-slate-700">
        ማዕረግ
        <select value={title} onChange={(e) => setTitle(e.target.value)} className={field}>
          {TITLES.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </label>
      {title === 'other' && (
        <input value={other} onChange={(e) => setOther(e.target.value)} placeholder="ለምሳሌ፡ ሊቀ ዲያቆናት" className={field} />
      )}
      <label className="block text-xs font-bold text-slate-700">
        ሙሉ ስም *
        <input value={name} onChange={(e) => setName(e.target.value)} className={field} />
      </label>
      <label className="block text-xs font-bold text-slate-700">
        ስልክ ቁጥር *
        <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" placeholder="09..." className={field} />
      </label>
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="flex-1 py-2.5 rounded-xl bg-[#0F2042] text-[#D4AF37] font-bold text-sm disabled:opacity-60">
          {busy ? 'በመመዝገብ ላይ...' : '➕ መዝግብ'}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm">
          ዝጋ
        </button>
      </div>
    </form>
  );
}

export default function AdminMembersPage() {
  const api = useMemo(() => createClient(), []);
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
    const { data, error } = await api
      .from('members')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) setErr(error.message);
    if (data) setMembers(data);
    setLoading(false);
  }

  useEffect(() => {
    (async () => {
      const { data: { user } } = await api.auth.getUser();
      if (!user) {
        router.replace('/login');
        return;
      }
      const { data: m } = await api
        .from('members')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (!m || !['admin', 'main_admin'].includes(m.role)) {
        router.replace('/');
        return;
      }
      setMe(m);
      await loadMembers();
    })();
  }, [api, router]);

  function canDelete(m) {
    if (m.id === me?.id || m.role === 'main_admin') return false;
    if (me?.role === 'main_admin') return true;
    return me?.role === 'admin' && ['member', 'teacher'].includes(m.role || 'member');
  }

  async function deleteMember(m) {
    setErr('');
    setMsg('');
    if (!confirm(`"${m.full_name}" ከአባላት ዝርዝር ሙሉ በሙሉ ይጥፋ? የመገኘት መዝገቡና የፈተና ውጤቱም አብሮ ይጠፋል። ይህ ሊመለስ አይችልም።`)) return;
    const { error } = await api.from('members').delete().eq('id', m.id);
    if (error) return setErr(error.message || 'ማጥፋት አልተቻለም።');
    setMembers((prev) => prev.filter((x) => x.id !== m.id));
    setMsg('አባሉ ተሰርዟል።');
  }

  async function updateMember(id, patch) {
    setErr('');
    setMsg('');
    if (patch.status === 'rejected') {
      if (!confirm('ይህን አባል ውድቅ ለማድረግ (ለጊዜው ለማገድ) እርግጠኛ ነዎት?')) return;
    }
    const { error } = await api.from('members').update(patch).eq('id', id);
    if (error) {
      setErr(error.message || 'ማዘመን አልተቻለም (main_admin ፈቃድ ሊያስፈልግ ይችላል)።');
      return;
    }
    setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
    setMsg('የአባሉ ሁኔታ ተዘምኗል!');
  }

  const filtered = useMemo(() => {
    return members.filter((m) => {
      if (tab === 'notif_off') { if (m.notifications_on !== false) return false; }
      else if (tab !== 'all' && m.status !== tab) return false;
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
  const notifOffCount = members.filter((m) => m.notifications_on === false).length;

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

        {me && (
          <AddMemberForm
            api={api}
            me={me}
            onAdded={(m) => {
              setMembers((prev) => [m, ...prev]);
              setTab('approved');
              setMsg(`${[m.title, m.full_name].filter(Boolean).join(' ')} ተመዝግቧል!`);
            }}
          />
        )}

        <div className="flex gap-2 overflow-x-auto pb-1">
          {[
            { key: 'pending', label: `⏳ የሚጠብቁ (${pendingCount})` },
            { key: 'approved', label: '✅ የጸደቁ' },
            { key: 'rejected', label: '🚫 የታገዱ/ውድቅ' },
            { key: 'notif_off', label: `🔕 ማሳወቂያ ያጠፉ (${notifOffCount})` },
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
                        {[m.title, m.full_name].filter(Boolean).join(' ') || 'ስም አልተገለጸም'}
                      </h3>
                      <p className="text-xs text-slate-600 truncate">
                        📧 {m.email || 'ኢሜይል የለም'}
                      </p>
                      {m.notifications_on === false && (
                        <p className="text-xs font-bold text-red-700">
                          🔕 ማሳወቂያ አጥፍቷል
                          {m.notifications_checked_at ? ` (${new Date(m.notifications_checked_at).toLocaleDateString()})` : ''}
                        </p>
                      )}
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

                      {canDelete(m) && (
                        <div className="pt-2 border-t border-slate-200 flex justify-end">
                          <button
                            type="button"
                            onClick={() => deleteMember(m)}
                            className="px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-bold"
                          >
                            🗑️ አባሉን አጥፋ
                          </button>
                        </div>
                      )}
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

                    {['admin', 'main_admin'].includes(me?.role) && m.id !== me.id && m.role !== 'main_admin' && (me.role === 'main_admin' || m.role !== 'admin') && (
                      <select
                        title="ሚና (Role)"
                        value={m.role || 'member'}
                        onChange={(e) => updateMember(m.id, { role: e.target.value })}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs bg-white font-semibold"
                      >
                        <option value="member">አባል (Member)</option>
                        <option value="teacher">መምህር (Teacher)</option>
                        {me.role === 'main_admin' && <option value="admin">አድሚን (Admin)</option>}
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
