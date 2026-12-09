'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '../../../lib/supabase/client';
import { KINDS, KIND_LABEL, uploadMedia } from '../../../lib/media';

const AUDIENCES = [
  ['all', 'ለሁሉም አባላት'],
  ['ordained', 'ምሥጢር ላዩ / ዲያቆናት ብቻ'],
  ['not_ordained', 'ገና ላላዩ ብቻ'],
];

export default function AdminPostsPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [userId, setUserId] = useState(null);
  const [ready, setReady] = useState(false);
  const [posts, setPosts] = useState([]);

  const [kind, setKind] = useState('lesson');
  const [audience, setAudience] = useState('all');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function loadPosts() {
    const { data } = await supabase
      .from('posts')
      .select('id, kind, title, audience, created_at, file_path')
      .order('created_at', { ascending: false })
      .limit(20);
    if (data) setPosts(data);
  }

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return router.replace('/login');
      const { data: me } = await supabase.from('members').select('role, status').eq('id', user.id).maybeSingle();
      if (!me || me.status !== 'approved' || !['teacher', 'admin', 'main_admin'].includes(me.role)) {
        return router.replace('/');
      }
      setUserId(user.id);
      setReady(true);
      loadPosts();
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function onSubmit(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!title.trim()) return setErr('ርዕስ ያስገቡ።');

    setBusy(true);
    try {
      let file_path = null;
      if (file) file_path = await uploadMedia(supabase, file, 'posts');

      const { error: insErr } = await supabase.from('posts').insert({
        author_id: userId,
        kind,
        title: title.trim(),
        body: body.trim() || null,
        file_path,
        audience,
      });
      if (insErr) throw insErr;

      setTitle('');
      setBody('');
      setFile(null);
      e.target.reset();
      setMsg('በተሳካ ሁኔታ ተለጥፏል!');
      loadPosts();
    } catch (ex) {
      setErr(ex.message || 'መለጠፍ አልተቻለም።');
    } finally {
      setBusy(false);
    }
  }

  async function removePost(p) {
    if (!confirm('ይህን ፖስት ማጥፋት ይፈልጋሉ?')) return;
    if (p.file_path) await supabase.storage.from('media').remove([p.file_path]);
    const { error: delErr } = await supabase.from('posts').delete().eq('id', p.id);
    if (!delErr) setPosts((list) => list.filter((x) => x.id !== p.id));
  }

  if (!ready) return <main className="p-6">በመጫን ላይ...</main>;

  return (
    <main className="min-h-screen bg-amber-50 p-4">
      <div className="max-w-xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-amber-900">ትምህርት / ፖስት መለጠፊያ</h1>
          <Link href="/" className="text-sm text-amber-800 underline">← ወደ ዋናው ገጽ</Link>
        </div>

        <form onSubmit={onSubmit} className="bg-white rounded-xl shadow p-5 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <select value={kind} onChange={(e) => setKind(e.target.value)} className="border rounded-lg p-2.5 text-sm">
              {KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <select value={audience} onChange={(e) => setAudience(e.target.value)} className="border rounded-lg p-2.5 text-sm">
              {AUDIENCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>

          <input required placeholder="ርዕስ (ለምሳሌ የእሁድ ትምህርት — ሥርዓተ ቅዳሴ)" value={title}
            onChange={(e) => setTitle(e.target.value)} className="w-full border rounded-lg p-3" />

          <textarea rows={4} placeholder="ዝርዝር ጽሑፍ ወይም ማብራሪያ (አማራጭ)" value={body}
            onChange={(e) => setBody(e.target.value)} className="w-full border rounded-lg p-3" />

          <div>
            <label className="block text-sm text-gray-600 mb-1">ፋይል (ድምፅ/ፖድካስት፣ PDF፣ ፎቶ/ፖስተር — እስከ 50MB)</label>
            <input type="file" accept="audio/*,video/*,image/*,.pdf"
              onChange={(e) => setFile(e.target.files?.[0] || null)} className="w-full text-sm" />
          </div>

          {err && <p className="text-red-600 text-sm">{err}</p>}
          {msg && <p className="text-green-700 text-sm">{msg}</p>}

          <button disabled={busy}
            className="w-full bg-amber-800 text-white rounded-lg p-3 font-semibold disabled:opacity-50">
            {busy ? 'በመጫን ላይ...' : 'ላክ / ልጠፍ'}
          </button>
        </form>

        <section className="space-y-2">
          <h2 className="font-bold text-amber-900">የቅርብ ጊዜ ፖስቶች</h2>
          {posts.map((p) => (
            <div key={p.id} className="bg-white rounded-xl shadow-sm p-3 flex items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-sm">{p.title}</p>
                <p className="text-xs text-gray-500">{KIND_LABEL[p.kind]} · {new Date(p.created_at).toLocaleDateString()}</p>
              </div>
              <button onClick={() => removePost(p)} className="text-xs text-red-700 border border-red-200 rounded px-2.5 py-1">
                አጥፋ
              </button>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}
