'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../lib/api/client';
import { formatEthiopianDate, formatEthiopianTime } from '../../../lib/ethiopianDate';
import PageHeader from '../../../components/PageHeader';
import BottomNav from '../../../components/BottomNav';

const STAFF = ['admin', 'main_admin', 'staff', 'teacher'];
const KINDS = [
  { value: 'sunday_class', label: '📖 የእሑድ ትምህርት' },
  { value: 'zema_practice', label: '🎼 የዜማ ልምምድ' },
  { value: 'meeting', label: '🤝 ስብሰባ' },
  { value: 'service', label: '⛪ አገልግሎት' },
  { value: 'event', label: '🎉 ልዩ መርሐ ግብር' },
  { value: 'other', label: '📌 ሌላ' },
];
const STATUS = {
  present: { label: '✅ ተገኝቷል', cls: 'bg-green-100 text-green-800 border-green-400' },
  late: { label: '⏰ ዘግይቷል', cls: 'bg-amber-100 text-amber-800 border-amber-400' },
  excused: { label: '📝 በፈቃድ', cls: 'bg-blue-100 text-blue-800 border-blue-400' },
  absent: { label: '❌ ቀርቷል', cls: 'bg-red-100 text-red-800 border-red-400' },
};
const field = 'w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm';
const nameOf = (m) => [m.title, m.full_name].filter(Boolean).join(' ');

// "2026-12-20T14:00" (የኮምፒውተሩ ሰዓት) ⇄ ISO
const toLocalInput = (iso) => {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};
const whenText = (iso) => {
  const d = new Date(iso);
  return `${formatEthiopianDate(iso, true)} • ${formatEthiopianTime(`${d.getHours()}:${d.getMinutes()}`)}`;
};

function GatheringImage({ api, path }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    api.storage.from('media').createSignedUrl(path, 3600).then(({ data }) => setUrl(data?.signedUrl || ''));
  }, [api, path]);
  if (!url) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" className="w-full aspect-video object-cover rounded-xl" />;
}

// አንድ ስብሰባ የመገኘት መዝገብ — አስተዳዳሪው ለእያንዳንዱ አባል ይመዘግባል
function AttendanceSheet({ api, me, g, members, onClose }) {
  const [marks, setMarks] = useState({});
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    api
      .from('attendance')
      .select('member_id, status')
      .eq('gathering_id', g.id)
      .then(({ data, error }) => {
        if (error) setErr(error.message);
        setMarks(Object.fromEntries((data || []).map((a) => [a.member_id, a.status])));
      });
  }, [api, g.id]);

  const eligible = members.filter(
    (m) => g.audience === 'all' || marks[m.id] || (g.audience === 'ordained' ? m.is_ordained : !m.is_ordained)
  );
  const shown = eligible.filter((m) => !q.trim() || nameOf(m).includes(q.trim()));
  const counts = Object.keys(STATUS).map((k) => `${STATUS[k].label} ${eligible.filter((m) => marks[m.id] === k).length}`);

  async function mark(memberId, status) {
    setErr('');
    if (marks[memberId] === status) {
      const { error } = await api.from('attendance').delete().eq('gathering_id', g.id).eq('member_id', memberId);
      if (error) return setErr(error.message);
      return setMarks((m) => {
        const n = { ...m };
        delete n[memberId];
        return n;
      });
    }
    const { error } = await api.from('attendance').upsert({
      gathering_id: g.id,
      member_id: memberId,
      status,
      method: 'admin',
      marked_by: me.id,
      marked_at: new Date().toISOString(),
    });
    if (error) return setErr(error.message);
    setMarks((m) => ({ ...m, [memberId]: status }));
  }

  async function restAbsent() {
    const rest = eligible.filter((m) => !marks[m.id]);
    if (!rest.length || !confirm(`ያልተመዘገቡ ${rest.length} አባላት "ቀርቷል" ይባሉ?`)) return;
    const now = new Date().toISOString();
    const { error } = await api
      .from('attendance')
      .upsert(rest.map((m) => ({ gathering_id: g.id, member_id: m.id, status: 'absent', method: 'admin', marked_by: me.id, marked_at: now })));
    if (error) return setErr(error.message);
    setMarks((mk) => ({ ...mk, ...Object.fromEntries(rest.map((m) => [m.id, 'absent'])) }));
  }

  return (
    <div className="bg-white rounded-2xl border-2 border-[#D4AF37]/60 p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-bold text-[#0F2042]">📋 {g.title}</h3>
          <p className="text-xs text-slate-500">{whenText(g.starts_at)}</p>
        </div>
        <button onClick={onClose} className="text-sm px-3 py-1 rounded-lg border border-slate-300">
          ዝጋ
        </button>
      </div>
      <p className="text-xs text-slate-600">{counts.join(' · ')} · ⬜ ያልተመዘገበ {eligible.filter((m) => !marks[m.id]).length}</p>
      {err && <div className="p-2 rounded-lg bg-red-50 text-red-700 text-sm">{err}</div>}
      <div className="flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 አባል ይፈልጉ..." className={field} />
        <button onClick={restAbsent} className="shrink-0 px-3 rounded-xl bg-red-50 text-red-700 text-xs font-bold border border-red-200">
          የቀሩትን ❌
        </button>
      </div>
      <ul className="divide-y divide-slate-100">
        {shown.map((m) => (
          <li key={m.id} className="py-2 flex flex-wrap items-center gap-2">
            <span className="flex-1 min-w-[8rem] text-sm font-semibold text-slate-800">{nameOf(m)}</span>
            {Object.entries(STATUS).map(([k, s]) => (
              <button
                key={k}
                onClick={() => mark(m.id, k)}
                className={`px-2 py-1 rounded-lg border text-xs ${marks[m.id] === k ? `${s.cls} font-bold` : 'border-slate-200 text-slate-500'}`}
              >
                {s.label}
              </button>
            ))}
          </li>
        ))}
        {!shown.length && <li className="py-4 text-center text-sm text-slate-500">አባል የለም። መጀመሪያ በ«አባላት» ገጽ ይመዝግቡ።</li>}
      </ul>
    </div>
  );
}

export default function AdminGatheringsPage() {
  const api = useMemo(() => createClient(), []);
  const router = useRouter();
  const [me, setMe] = useState(null);
  const [list, setList] = useState([]);
  const [members, setMembers] = useState([]);
  const [tab, setTab] = useState('upcoming');
  const [sheet, setSheet] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const blank = () => {
    const d = new Date();
    d.setHours(d.getHours() + 1, 0, 0, 0);
    return { id: null, title: '', kind: 'meeting', starts: toLocalInput(d), location: '', description: '', audience: 'all', image_path: null, notify: true };
  };
  const [form, setForm] = useState(blank);
  const [file, setFile] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const load = useCallback(async () => {
    const [g, m] = await Promise.all([
      api.from('gatherings').select('*').order('starts_at', { ascending: false }).limit(300),
      api.from('members_public').select('id, title, full_name, is_ordained').order('full_name'),
    ]);
    if (g.error || m.error) setErr((g.error || m.error).message);
    setList(g.data || []);
    setMembers(m.data || []);
  }, [api]);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await api.auth.getUser();
      if (!user) return router.replace('/login');
      const { data } = await api.from('members').select('id, role').eq('id', user.id).maybeSingle();
      if (!data || !STAFF.includes(data.role)) return router.replace('/');
      setMe(data);
      load();
    })();
  }, [api, router, load]);

  async function save(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!form.title.trim()) return setErr('የስብሰባውን ስም ያስገቡ።');
    if (!form.starts) return setErr('ቀን እና ሰዓት ያስገቡ።');
    setBusy(true);
    let uploaded = null;
    try {
      const old = form.id ? list.find((x) => x.id === form.id)?.image_path : null;
      let image_path = form.image_path;
      if (file) {
        const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
        uploaded = `gatherings/${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
        const { error } = await api.storage.from('media').upload(uploaded, file, { contentType: file.type || 'image/jpeg' });
        if (error) throw error;
        image_path = uploaded;
      }
      const row = {
        title: form.title.trim(),
        kind: form.kind,
        starts_at: new Date(form.starts).toISOString(),
        location: form.location.trim() || null,
        description: form.description.trim() || null,
        audience: form.audience,
        image_path: image_path || null,
      };
      const q = form.id
        ? api.from('gatherings').update(row).eq('id', form.id)
        : api.from('gatherings').insert({ ...row, self_checkin: false, created_by: me.id });
      const { data: saved, error } = await q.select('*').single();
      if (error) throw error;
      uploaded = null;
      if (old && old !== saved.image_path) await api.storage.from('media').remove([old]).catch(() => {});
      if (form.notify) {
        await api.from('notifications').insert({
          created_by: me.id,
          title: `📅 ${saved.title}`,
          body: `🕒 ${whenText(saved.starts_at)}${saved.location ? ` • 📍 ${saved.location}` : ''}${saved.description ? `\n${saved.description.slice(0, 120)}` : ''}`,
          link: '/gatherings',
          kind: 'gathering',
          audience: saved.audience,
          push: true,
        });
      }
      setMsg(form.id ? 'ስብሰባው ተስተካክሏል!' : `"${saved.title}" ተፈጥሯል${form.notify ? '፤ ማሳወቂያ ተልኳል' : ''}!`);
      setForm(blank());
      setFile(null);
      load();
    } catch (e2) {
      if (uploaded) await api.storage.from('media').remove([uploaded]).catch(() => {});
      setErr(e2?.message || 'ማስቀመጥ አልተቻለም።');
    } finally {
      setBusy(false);
    }
  }

  async function del(g) {
    if (!confirm(`"${g.title}" ይጥፋ? የመገኘት መዝገቡም አብሮ ይጠፋል።`)) return;
    const { error } = await api.from('gatherings').delete().eq('id', g.id);
    if (error) return setErr(error.message);
    if (g.image_path) await api.storage.from('media').remove([g.image_path]).catch(() => {});
    if (sheet?.id === g.id) setSheet(null);
    setList((l) => l.filter((x) => x.id !== g.id));
  }

  const upcoming = (g) => new Date(g.ends_at || new Date(g.starts_at).getTime() + 6 * 3600000) >= new Date();
  const shown = list.filter((g) => (tab === 'upcoming' ? upcoming(g) : !upcoming(g)));
  if (tab === 'upcoming') shown.sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));

  return (
    <div className="min-h-screen bg-[#f6f4ee] pb-24">
      <PageHeader title="ስብሰባዎች እና መገኘት" subtitle="መፍጠር፣ ማሳወቅ፣ መገኘት መያዝ" fallbackHref="/admin" />
      <main className="max-w-2xl mx-auto p-4 space-y-4">
        <form onSubmit={save} className="bg-white rounded-2xl border-2 border-[#D4AF37]/60 p-4 space-y-3">
          <h2 className="font-bold text-[#0F2042]">{form.id ? '✏️ ስብሰባ ማስተካከያ' : '➕ አዲስ ስብሰባ'}</h2>
          {msg && <div className="p-2 rounded-lg bg-green-50 text-green-700 text-sm">✅ {msg}</div>}
          {err && <div className="p-2 rounded-lg bg-red-50 text-red-700 text-sm">{err}</div>}
          <label className="block text-xs font-bold text-slate-700">
            ስም *
            <input value={form.title} onChange={set('title')} placeholder="ለምሳሌ፡ የወርሃዊ አባላት ስብሰባ" className={field} />
          </label>
          <label className="block text-xs font-bold text-slate-700">
            ቀን እና ሰዓት *
            <input type="datetime-local" value={form.starts} onChange={set('starts')} className={field} />
            {form.starts && <span className="block mt-1 font-normal text-[#0F2042]">🗓️ {whenText(new Date(form.starts).toISOString())}</span>}
          </label>
          <div className="text-xs font-bold text-slate-700 space-y-1">
            ምስል / ፖስተር (አማራጭ)
            {form.image_path && !file && <GatheringImage api={api} path={form.image_path} />}
            <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} className="block w-full text-sm font-normal" />
            {(file || form.image_path) && (
              <button type="button" onClick={() => { setFile(null); setForm((f) => ({ ...f, image_path: null })); }} className="text-red-600 font-normal">
                ምስሉን አስወግድ
              </button>
            )}
          </div>
          <label className="block text-xs font-bold text-slate-700">
            መግለጫ
            <textarea value={form.description} onChange={set('description')} rows={3} placeholder="አጀንዳ ወይም ማስታወሻ..." className={field} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-xs font-bold text-slate-700">
              ዓይነት
              <select value={form.kind} onChange={set('kind')} className={field}>
                {KINDS.map((k) => (
                  <option key={k.value} value={k.value}>{k.label}</option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-bold text-slate-700">
              ለማን
              <select value={form.audience} onChange={set('audience')} className={field}>
                <option value="all">ለሁሉም</option>
                <option value="ordained">ለዲያቆናት/ካህናት</option>
                <option value="not_ordained">ላልተሾሙ</option>
              </select>
            </label>
          </div>
          <label className="block text-xs font-bold text-slate-700">
            ቦታ
            <input value={form.location} onChange={set('location')} className={field} />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.notify} onChange={set('notify')} />
            🔔 ለአባላት ማሳወቂያ ይላክ (አፑ ላላቸው)
          </label>
          <div className="flex gap-2">
            <button disabled={busy || !me} className="flex-1 py-2.5 rounded-xl bg-[#0F2042] text-[#D4AF37] font-bold text-sm disabled:opacity-60">
              {busy ? 'በማስቀመጥ ላይ...' : form.id ? '💾 አስቀምጥ' : '🚀 ፍጠር'}
            </button>
            {form.id && (
              <button type="button" onClick={() => { setForm(blank()); setFile(null); }} className="px-4 rounded-xl border border-slate-300 text-sm">
                ተው
              </button>
            )}
          </div>
        </form>

        {sheet && me && <AttendanceSheet api={api} me={me} g={sheet} members={members} onClose={() => setSheet(null)} />}

        <div className="flex gap-2">
          {[
            ['upcoming', '🔜 የሚመጡ'],
            ['past', '🕘 ያለፉ'],
          ].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`px-4 py-1.5 rounded-full text-sm ${tab === k ? 'bg-[#0F2042] text-[#D4AF37] font-bold' : 'bg-white text-slate-600'}`}>
              {l}
            </button>
          ))}
        </div>
        {shown.map((g) => (
          <div key={g.id} className="bg-white rounded-2xl p-4 shadow-sm space-y-2">
            {g.image_path && <GatheringImage api={api} path={g.image_path} />}
            <h3 className="font-bold text-[#0F2042]">{g.title}</h3>
            <p className="text-xs text-slate-600">🕒 {whenText(g.starts_at)}{g.location ? ` • 📍 ${g.location}` : ''}</p>
            {g.description && <p className="text-sm text-slate-700 whitespace-pre-line">{g.description}</p>}
            <div className="flex gap-2 flex-wrap">
              <button onClick={() => { setSheet(g); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="px-3 py-1.5 rounded-lg bg-[#0F2042] text-[#D4AF37] text-xs font-bold">
                📋 መገኘት ያዝ
              </button>
              <button
                onClick={() => {
                  setForm({ id: g.id, title: g.title, kind: g.kind, starts: toLocalInput(g.starts_at), location: g.location || '', description: g.description || '', audience: g.audience, image_path: g.image_path, notify: false });
                  setFile(null);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
              >
                ✏️ አስተካክል
              </button>
              <button onClick={() => del(g)} className="px-3 py-1.5 rounded-lg bg-red-50 text-red-700 text-xs">
                🗑️
              </button>
            </div>
          </div>
        ))}
        {!shown.length && <p className="text-center text-sm text-slate-500 py-6">ስብሰባ የለም።</p>}
      </main>
      <BottomNav />
    </div>
  );
}
