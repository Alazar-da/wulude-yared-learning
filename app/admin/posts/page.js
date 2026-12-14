'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../lib/supabase/client';
import { KINDS, uploadMedia } from '../../../lib/media';
import BottomNav from '../../../components/BottomNav';

const STAFF_ROLES = ['teacher', 'admin', 'main_admin'];

export default function AdminPostsPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [userId, setUserId] = useState(null);
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState('podcast');
  const [audience, setAudience] = useState('all');
  const [body, setBody] = useState('');
  const [file, setFile] = useState(null);
  const [coverFile, setCoverFile] = useState(null);
  const [allowDownload, setAllowDownload] = useState(false);

  const [posts, setPosts] = useState([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function loadPosts() {
    const { data } = await supabase
      .from('posts')
      .select('id, title, kind, audience, allow_download, created_at')
      .order('created_at', { ascending: false })
      .limit(30);
    if (data) setPosts(data);
  }

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace('/login');
        return;
      }
      const { data: m } = await supabase
        .from('members')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();

      if (!m || !STAFF_ROLES.includes(m.role)) {
        router.replace('/');
        return;
      }
      setUserId(user.id);
      loadPosts();
    }
    init();
  }, [supabase, router]);

  async function onSubmit(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!title.trim()) {
      setErr('እባክዎ ርዕስ ያስገቡ።');
      return;
    }

    setSaving(true);
    try {
      let filePath = null;
      let coverPath = null;
      if (file) filePath = await uploadMedia(supabase, file, 'posts');
      if (coverFile) coverPath = await uploadMedia(supabase, coverFile, 'posts');

      const { error: insertErr } = await supabase.from('posts').insert({
        author_id: userId,
        title: title.trim(),
        kind,
        audience,
        body: body.trim() || null,
        file_path: filePath,
        cover_path: coverPath,
        allow_download: allowDownload,
      });

      if (insertErr) throw insertErr;

      setTitle('');
      setBody('');
      setFile(null);
      setCoverFile(null);
      setAllowDownload(false);
      setMsg('በትክክል ተለቋል!');
      await loadPosts();
    } catch (error) {
      setErr(error.message || 'መጫን አልተቻለም።');
    } finally {
      setSaving(false);
    }
  }

  async function togglePostDownload(p) {
    await supabase
      .from('posts')
      .update({ allow_download: !p.allow_download })
      .eq('id', p.id);
    await loadPosts();
  }

  async function deletePost(id) {
    await supabase.from('posts').delete().eq('id', id);
    await loadPosts();
  }

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#D4AF37]';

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
          <h1 className="text-base font-bold text-[#D4AF37]">ትምህርት እና ፖስተር መጫኛ</h1>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-5 space-y-6">
        <form
          onSubmit={onSubmit}
          className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4"
        >
          <h2 className="text-sm font-bold text-[#0F2042]">አዲስ ትምህርት / ፖስተር ልቀቅ</h2>

          <input
            className={inputCls}
            required
            placeholder="ርዕስ (ለምሳሌ፦ የዕለቱ የቅኔ ትምህርት)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select className={inputCls} value={kind} onChange={(e) => setKind(e.target.value)}>
              {KINDS.map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>

            <select className={inputCls} value={audience} onChange={(e) => setAudience(e.target.value)}>
              <option value="all">ለሁሉም አባላት</option>
              <option value="ordained">ለካህናት / ዲያቆናት ብቻ</option>
              <option value="not_ordained">ለምዕመናን ብቻ</option>
            </select>
          </div>

          <textarea
            className={inputCls}
            rows={3}
            placeholder="ማብራሪያ ወይም የትምህርቱ ጽሑፍ (አማራጭ)"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />

          <div className="space-y-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div>
              <label className="block text-xs font-bold text-[#0F2042] mb-1">
                ዋና ፋይል (ድምፅ፣ ቪዲዮ፣ PDF ወይም ፖስተር)
              </label>
              <input
                type="file"
                accept="audio/*,video/*,image/*,.pdf"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="text-xs text-slate-700 w-full"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F2042] mb-1">
                የመምህር / የትምህርቱ ፎቶ (Cover Image — አማራጭ)
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                className="text-xs text-slate-700 w-full"
              />
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl border-2 border-[#0F2042]/20 bg-[#0F2042]/5 cursor-pointer">
            <div>
              <p className="text-sm font-bold text-[#0F2042]">
                {allowDownload ? '🔓 ማውረድ / Offline ተፈቅዷል (ON)' : '🔒 በአፑ ውስጥ ብቻ (ማውረድ OFF)'}
              </p>
              <p className="text-xs text-slate-500">
                ሲበራ አባላት ፋይሉን Offline ማስቀመጥና ማውረድ ይችላሉ
              </p>
            </div>
            <input
              type="checkbox"
              checked={allowDownload}
              onChange={(e) => setAllowDownload(e.target.checked)}
              className="w-5 h-5 accent-[#0F2042]"
            />
          </label>

          {err && <p className="text-red-600 text-xs font-semibold">{err}</p>}
          {msg && <p className="text-emerald-700 text-xs font-semibold">{msg}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 rounded-xl bg-[#0F2042] hover:bg-[#162d5c] text-[#D4AF37] font-bold text-sm shadow disabled:opacity-60"
          >
            {saving ? 'በመጫን ላይ...' : 'ልቀቅ (Publish)'}
          </button>
        </form>

        <section className="space-y-2.5">
          <h2 className="text-sm font-bold text-[#0F2042]">የተለቀቁ ትምህርቶች ({posts.length})</h2>
          {posts.map((p) => (
            <div
              key={p.id}
              className="bg-white rounded-xl border border-slate-200 p-3.5 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#0F2042] truncate">{p.title}</p>
                <p className="text-[11px] text-slate-500">
                  {new Date(p.created_at).toLocaleDateString()} ·{' '}
                  {p.allow_download ? '🔓 ማውረድ ይቻላል' : '🔒 አፑ ውስጥ ብቻ'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => togglePostDownload(p)}
                  className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  {p.allow_download ? 'ዝጋ' : 'ፍቀድ'}
                </button>
                <button
                  type="button"
                  onClick={() => deletePost(p.id)}
                  className="px-2.5 py-1 rounded-lg bg-red-50 text-red-600 text-xs font-semibold"
                >
                  አጥፋ
                </button>
              </div>
            </div>
          ))}
        </section>
      </main>

      <BottomNav isStaff={true} />
    </div>
  );
}
