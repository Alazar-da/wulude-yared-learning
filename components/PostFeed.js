'use client';
import { useEffect, useMemo, useState } from 'react';
import { createClient } from '../lib/supabase/client';
import { KINDS, KIND_LABEL } from '../lib/media';
import MediaView from './MediaView';

const AUDIENCE_NOTE = {
  ordained: 'ለካህናት/ዲያቆናት ብቻ',
  not_ordained: 'ለምዕመናን ብቻ',
};

export default function PostFeed({ userId }) {
  const supabase = useMemo(() => createClient(), []);
  const [kind, setKind] = useState('all');
  const [posters, setPosters] = useState([]);
  const [posts, setPosts] = useState([]);
  const [authors, setAuthors] = useState({});
  const [seen, setSeen] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Load horizontal announcement posters once
  useEffect(() => {
    let alive = true;
    supabase
      .from('posts')
      .select('*')
      .in('kind', ['poster', 'announcement'])
      .order('created_at', { ascending: false })
      .limit(10)
      .then(({ data }) => {
        if (alive && data) setPosters(data);
      });
    return () => { alive = false; };
  }, [supabase]);

  // Load main feed
  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      setError('');
      let q = supabase
        .from('posts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);

      if (kind !== 'all') q = q.eq('kind', kind);

      const { data, error: err } = await q;
      if (!alive) return;
      if (err) {
        setError('ትምህርቶችን ማምጣት አልተቻለም።');
        setLoading(false);
        return;
      }

      setPosts(data || []);
      setLoading(false);

      const ids = [...new Set((data || []).map((p) => p.author_id).filter(Boolean))];
      if (ids.length) {
        const { data: a } = await supabase
          .from('members_public')
          .select('id, full_name')
          .in('id', ids);
        if (alive && a) {
          setAuthors((prev) => ({
            ...prev,
            ...Object.fromEntries(a.map((x) => [x.id, x.full_name])),
          }));
        }
      }
    })();
    return () => { alive = false; };
  }, [kind, supabase]);

  useEffect(() => {
    supabase
      .from('post_views')
      .select('post_id')
      .eq('member_id', userId)
      .then(({ data }) => {
        if (data) setSeen(new Set(data.map((v) => v.post_id)));
      });
  }, [userId, supabase]);

  async function markSeen(postId) {
    if (seen.has(postId)) return;
    const { error: err } = await supabase
      .from('post_views')
      .upsert(
        { post_id: postId, member_id: userId },
        { onConflict: 'post_id,member_id', ignoreDuplicates: true }
      );
    if (!err) setSeen((prev) => new Set(prev).add(postId));
  }

  return (
    <section className="space-y-5">
      {posters.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-bold uppercase tracking-wide text-[#0F2042]">
              📢 ማስታወቂያ እና ፖስተሮች
            </h2>
            <span className="text-[11px] text-slate-500">ወደ ጎን ያንሸራትቱ →</span>
          </div>
          <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2">
            {posters.map((p) => (
              <div
                key={`poster-${p.id}`}
                onClick={() => markSeen(p.id)}
                className="snap-start shrink-0 w-72 sm:w-80 bg-white rounded-2xl border border-[#D4AF37]/50 shadow-sm p-3 space-y-2"
              >
                {p.file_path && (
                  <MediaView path={p.file_path} allowDownload={Boolean(p.allow_download)} />
                )}
                <h3 className="font-bold text-sm text-[#0F2042] line-clamp-1">{p.title}</h3>
                {p.body && (
                  <p className="text-xs text-slate-600 line-clamp-2 whitespace-pre-wrap">{p.body}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-2 overflow-x-auto pb-1">
        {[['all', 'ሁሉም'], ...KINDS].map(([k, l]) => (
          <button
            key={k}
            onClick={() => setKind(k)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 border transition ${
              kind === k
                ? 'bg-[#0F2042] text-[#D4AF37] border-[#0F2042] shadow-sm'
                : 'bg-white text-slate-700 border-slate-200 hover:border-[#D4AF37]'
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      {error && <p className="text-red-600 text-sm">{error}</p>}
      {loading && <p className="text-slate-500 text-sm">በመጫን ላይ...</p>}
      {!loading && posts.length === 0 && (
        <p className="text-slate-600 text-sm">በዚህ ምድብ ምንም ትምህርት የለም።</p>
      )}

      <div className="space-y-4">
        {posts.map((p) => (
          <article
            key={p.id}
            onClick={() => markSeen(p.id)}
            className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-block px-2 py-0.5 rounded-md bg-[#0F2042]/10 text-[#0F2042] text-[10px] font-bold mb-1">
                  {KIND_LABEL[p.kind] || p.kind}
                </span>
                <h3 className="font-bold text-base text-[#0F2042]">{p.title}</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {new Date(p.created_at).toLocaleDateString()}
                  {authors[p.author_id] ? ` · ${authors[p.author_id]}` : ''}
                  {AUDIENCE_NOTE[p.audience] ? ` · ${AUDIENCE_NOTE[p.audience]}` : ''}
                </p>
              </div>
              {seen.has(p.id) && (
                <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap">
                  ✓ ታይቷል
                </span>
              )}
            </div>

            {p.cover_path && (
              <MediaView path={p.cover_path} allowDownload={Boolean(p.allow_download)} />
            )}

            {p.body && (
              <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                {p.body}
              </p>
            )}

            {p.file_path && (
              <MediaView path={p.file_path} allowDownload={Boolean(p.allow_download)} />
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
