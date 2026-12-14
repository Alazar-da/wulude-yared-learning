'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '../lib/supabase/client';
import { formatEthiopianDate } from '../lib/ethiopianDate';
import MediaView from './MediaView';

function PosterSlide({ post }) {
  const supabase = useMemo(() => createClient(), []);
  const [imgUrl, setImgUrl] = useState('');

  useEffect(() => {
    let active = true;
    const targetPath = post.cover_path || post.file_path;
    if (!targetPath) return;
    if (typeof window !== 'undefined' && !window.navigator.onLine) return;
    (async () => {
      try {
        const { data } = await supabase.storage.from('media').createSignedUrl(targetPath, 3600);
        if (data?.signedUrl && active) setImgUrl(data.signedUrl);
      } catch {
        // ignore
      }
    })();
    return () => {
      active = false;
    };
  }, [post.cover_path, post.file_path, supabase]);

  return (
    <div className="w-full shrink-0 snap-center relative rounded-2xl overflow-hidden bg-[#0F2042] border-2 border-[#D4AF37]/70 shadow-md h-44 flex items-end">
      {imgUrl ? (
        <img
          src={imgUrl}
          alt={post.title || 'ፖስተር'}
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-[#0F2042] via-[#173061] to-[#0F2042]" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
      <div className="relative z-10 p-3.5 w-full">
        <span className="inline-block px-2 py-0.5 rounded-full bg-[#D4AF37] text-[#0F2042] text-[10px] font-bold mb-1">
          📢 ፖስተር / ማስታወቂያ
        </span>
        <h3 className="text-sm font-bold text-white line-clamp-1">{post.title}</h3>
        {post.body && (
          <p className="text-[11px] text-slate-200 line-clamp-2 mt-0.5">{post.body}</p>
        )}
      </div>
    </div>
  );
}

export default function PostFeed({ posts = [], isStaff = false, onDeleted }) {
  const supabase = useMemo(() => createClient(), []);
  const [filter, setFilter] = useState('all');
  const [slideIdx, setSlideIdx] = useState(0);
  const carouselRef = useRef(null);

  const posters = useMemo(
    () => posts.filter((p) => p.kind === 'poster' || p.kind === 'announcement'),
    [posts]
  );

  // ራሱ ወደ ጎን የሚዞር ፖስተር (Auto-slide every 4 seconds)
  useEffect(() => {
    if (posters.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => {
        const next = (prev + 1) % posters.length;
        if (carouselRef.current) {
          carouselRef.current.scrollTo({
            left: carouselRef.current.clientWidth * next,
            behavior: 'smooth',
          });
        }
        return next;
      });
    }, 4000);
    return () => clearInterval(timer);
  }, [posters.length]);

  const feedPosts = useMemo(() => {
    if (filter === 'all') return posts;
    if (filter === 'audio') return posts.filter((p) => p.kind === 'audio' || p.kind === 'podcast');
    return posts.filter((p) => p.kind === filter);
  }, [posts, filter]);

  async function handleDelete(postId) {
    if (!confirm('ይህን ፖስት ማጥፋት ይፈልጋሉ?')) return;
    const { error } = await supabase.from('posts').delete().eq('id', postId);
    if (!error && onDeleted) onDeleted(postId);
  }

  return (
    <div className="space-y-4">
      {/* ራሱ የሚዞር የፖስተር ቦታ */}
      {posters.length > 0 ? (
        <div className="space-y-2">
          <div
            ref={carouselRef}
            className="flex overflow-x-auto snap-x snap-mandatory gap-3 no-scrollbar scroll-smooth"
          >
            {posters.map((p) => (
              <PosterSlide key={p.id} post={p} />
            ))}
          </div>
          {posters.length > 1 && (
            <div className="flex justify-center gap-1.5">
              {posters.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSlideIdx(idx);
                    carouselRef.current?.scrollTo({
                      left: carouselRef.current.clientWidth * idx,
                      behavior: 'smooth',
                    });
                  }}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === slideIdx ? 'w-5 bg-[#0F2042]' : 'w-1.5 bg-slate-300'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-gradient-to-r from-[#0F2042] to-[#1a3468] border-2 border-[#D4AF37]/60 p-4 text-white shadow-sm">
          <span className="inline-block px-2 py-0.5 rounded-full bg-[#D4AF37] text-[#0F2042] text-[10px] font-bold">
            ✨ ውሉደ ያሬድ ዘ-ጃቴ
          </span>
          <p className="text-sm font-bold mt-1.5 text-[#D4AF37]">
            የማኅበሩ ልዩ ፖስተሮች እና ማስታወቂያዎች
          </p>
          <p className="text-xs text-slate-200 mt-0.5">
            አዲስ ፖስተር ሲለቀቅ እዚህ ላይ ራሱ እየተቀያየረ ይታያል።
          </p>
        </div>
      )}

      {/* የማጣሪያ ቁልፎች */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {[
          { key: 'all', label: 'ሁሉም' },
          { key: 'audio', label: '🎧 የድምፅ ትምህርት' },
          { key: 'photo', label: '🖼️ ፎቶ' },
          { key: 'text', label: '📝 ጽሑፍ' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition ${
              filter === tab.key
                ? 'bg-[#0F2042] text-[#D4AF37] border-[#0F2042]'
                : 'bg-white text-slate-700 border-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* የልጥፎች ዝርዝር */}
      {feedPosts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
          ምንም ልጥፍ የለም።
        </div>
      ) : (
        <div className="space-y-3">
          {feedPosts.map((post) => (
            <article
              key={post.id}
              className="bg-white rounded-2xl border border-[#D4AF37]/35 p-4 shadow-sm space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold text-[#0F2042] bg-[#D4AF37]/25 px-2 py-0.5 rounded-md">
                    {post.kind === 'audio' || post.kind === 'podcast'
                      ? '🎧 የድምፅ ትምህርት'
                      : post.kind === 'poster' || post.kind === 'announcement'
                      ? '📢 ፖስተር'
                      : post.kind === 'photo'
                      ? '🖼️ ፎቶ'
                      : '📝 ጽሑፍ'}
                  </span>
                  <h3 className="text-base font-bold text-[#0F2042] mt-1">{post.title}</h3>
                  <p className="text-[11px] text-slate-400">
                    {formatEthiopianDate(post.created_at, false)}
                  </p>
                </div>

                {isStaff && (
                  <button
                    type="button"
                    onClick={() => handleDelete(post.id)}
                    className="text-xs text-red-600 hover:underline font-semibold shrink-0"
                  >
                    🗑️ አጥፋ
                  </button>
                )}
              </div>

              {post.body && (
                <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                  {post.body}
                </p>
              )}

              {(post.file_path || post.cover_path) && (
                <MediaView
                  path={post.file_path}
                  coverPath={post.cover_path}
                  kind={post.kind}
                  title={post.title}
                  allowDownload={!!post.allow_download}
                />
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
