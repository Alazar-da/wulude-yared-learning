'use client';
import { useEffect, useMemo, useState } from 'react';
import { createClient } from '../lib/supabase/client';
import { KINDS, KIND_LABEL } from '../lib/media';
import MediaView from './MediaView';

const AUDIENCE_NOTE = { ordained: 'ለካህናት/ዲያቆናት ብቻ', not_ordained: 'ለምዕመናን ብቻ' };

export default function PostFeed({ userId }) {
  const supabase = useMemo(() => createClient(), []);
  const [kind, setKind] = useState('all');
  const [posts, setPosts] = useState([]);
  const [authors, setAuthors] = useState({});
  const [seen, setSeen] = useState(new Set());
  const [openId, setOpenId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      setError('');
      let q = supabase.from('posts').select('*').order('created_at', { ascending: false }).limit(50);
      if (kind !== 'all') q = q.eq('kind', kind);
      const { data, error: err } = await q;
      if (!alive) return;
      if (err) {
        setError(err.message);
        setLoading(false);
        return;
      }
      setPosts(data);
      setLoading(false);

      const ids = [...new Set(data.map((p) => p.author_id).filter(Boolean))];
      if (ids.length) {
        const { data: a } = await supabase.from('members_public').select('id, full_name').in('id', ids);
        if (alive && a) setAuthors((prev) => ({ ...prev, ...Object.fromEntries(a.map((x) => [x.id, x.full_name])) }));
      }
    })();
    return () => { alive = false; };
  }, [kind, supabase]);

  // የራሴ እይታዎች (✓ ምልክት ለማሳየት)
  useEffect(() => {
    supabase.from('post_views').select('post_id').eq('member_id', userId).then(({ data }) => {
      if (data) setSeen(new Set(data.map((v) => v.post_id)));
    });
  }, [userId, supabase]);

  async function toggle(p) {
    if (openId === p.id) return setOpenId(null);
    setOpenId(p.id);
    if (!seen.has(p.id)) {
      const { error: err } = await supabase
        .from('post_views')
        .upsert({ post_id: p.id, member_id: userId }, { onConflict: 'post_id,member_id', ignoreDuplicates: true });
      if (!err) setSeen((prev) => new Set(prev).add(p.id));
    }
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {[['all', 'ሁሉም'], ...KINDS].map(([k, l]) => (
          <button key={k} onClick={() => setKind(k)}
            className={`px-3 py-1.5 rounded-full border text-sm ${kind === k ? 'bg-amber-800 text-white' : 'bg-white'}`}>
            {l}
          </button>
        ))}
      </div>

      {error && <p className="text-red-600 text-sm">{error}</p>}
      {loading && <p className="text-gray-500">በመጫን ላይ...</p>}
      {!loading && posts.length === 0 && <p className="text-gray-600">ምንም ፖስት የለም።</p>}

      {posts.map((p) => {
        const open = openId === p.id;
        return (
          <article key={p.id} className="bg-white rounded-xl shadow p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-bold text-amber-900">{p.title}</h3>
                <p className="text-xs text-gray-500">
                  {KIND_LABEL[p.kind]} · {new Date(p.created_at).toLocaleDateString()}
                  {authors[p.author_id] ? ` · ${authors[p.author_id]}` : ''}
                  {AUDIENCE_NOTE[p.audience] ? ` · ${AUDIENCE_NOTE[p.audience]}` : ''}
                </p>
              </div>
              {seen.has(p.id) && <span className="text-green-700 text-sm whitespace-nowrap">✓ ታይቷል</span>}
            </div>

            {p.body && (
              <p className={`text-gray-700 whitespace-pre-wrap ${open ? '' : 'line-clamp-2'}`}>{p.body}</p>
            )}
            {open && p.file_path && <MediaView path={p.file_path} />}

            <button onClick={() => toggle(p)} className="text-sm text-amber-800 underline">
              {open ? 'ዝጋ' : p.file_path ? 'ክፈት / አዳምጥ' : 'ሙሉውን አንብብ'}
            </button>
          </article>
        );
      })}
    </section>
  );
}
