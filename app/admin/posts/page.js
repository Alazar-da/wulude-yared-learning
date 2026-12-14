'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../lib/supabase/client';
import PageHeader from '../../../components/PageHeader';
import BottomNav from '../../../components/BottomNav';

const KINDS = [
  { key: 'poster', label: '📢 ፖስተር (Auto-Slide)', desc: 'ከላይ ራሱ የሚዞር ፖስተር' },
  { key: 'photo', label: '🖼️ ፎቶ', desc: 'ምስል እና መግለጫ' },
  { key: 'audio', label: '🎧 የድምፅ ትምህርት', desc: 'ድምፅ + አማራጭ ከቨር ፎቶ' },
  { key: 'text', label: '📝 ጽሑፍ ብቻ', desc: 'መልዕክት ወይም ማስታወቂያ' },
];

export default function AdminPostsPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [userId, setUserId] = useState(null);
  const [kind, setKind] = useState('poster');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState('all');
  const [allowDownload, setAllowDownload] = useState(false);

  const [mediaFile, setMediaFile] = useState(null);
  const [coverFile, setCoverFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace('/login');
        return;
      }
      const { data: m } = await supabase
        .from('members')
        .select('id, role')
        .eq('id', user.id)
        .maybeSingle();
      if (!m || !['admin', 'main_admin', 'staff', 'teacher'].includes(m.role)) {
        router.replace('/');
        return;
      }
      setUserId(user.id);
    })();
  }, [supabase, router]);

  async function uploadToMedia(file, folder) {
    const ext = file.name.split('.').pop() || 'bin';
    const safeName = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
    const path = `${folder}/${safeName}`;
    const { error } = await supabase.storage
      .from('media')
      .upload(path, file, { upsert: false, contentType: file.type || undefined });
    if (error) throw error;
    return path;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErr('');
    setMsg('');

    if (!userId) return;
    if (!title.trim()) {
      setErr('እባክዎ የልጥፉን ርዕስ ያስገቡ።');
      return;
    }
    if ((kind === 'poster' || kind === 'photo' || kind === 'audio') && !mediaFile) {
      setErr(
        kind === 'audio'
          ? 'እባክዎ የድምፅ ፋይል (MP3/M4A) ይምረጡ።'
          : 'እባክዎ ፎቶ ወይም ፖስተር ምስል ይምረጡ።'
      );
      return;
    }

    setSubmitting(true);
    try {
      let filePath = null;
      let coverPath = null;

      if (mediaFile && kind !== 'text') {
        filePath = await uploadToMedia(mediaFile, 'posts');
      }
      if (coverFile && kind === 'audio') {
        coverPath = await uploadToMedia(coverFile, 'covers');
      }

      const { error: insErr } = await supabase.from('posts').insert({
        author_id: userId,
        kind,
        title: title.trim(),
        body: body.trim() || null,
        audience,
        file_path: filePath,
        cover_path: coverPath,
        allow_download: allowDownload,
      });

      if (insErr) throw insErr;

      setTitle('');
      setBody('');
      setMediaFile(null);
      setCoverFile(null);
      setMsg('ልጥፉ (ከፋይሉ ጋር) በትክክል ተለቋል!');
    } catch (error) {
      setErr(error?.message || 'ልጥፉን መልቀቅ አልተቻለም።');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f6f4ee] pb-24">
      <PageHeader
        title="አዲስ ልጥፍ / ትምህርት መልቀቂያ"
        subtitle="ፖስተር፣ ፎቶ፣ የድምፅ ትምህርት ወይም ጽሑፍ"
        fallbackHref="/admin"
      />

      <main className="max-w-3xl mx-auto p-4">
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border-2 border-[#D4AF37]/50 p-5 shadow-sm space-y-5"
        >
          {msg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-sm font-semibold">
              ✅ {msg}
            </div>
          )}
          {err && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-700 text-sm font-medium">
              ⚠️ {err}
            </div>
          )}

          {/* ግልጽ መስመር ያላቸው የልጥፍ ዓይነት አማራጮች */}
          <div>
            <label className="block text-sm font-bold text-[#0F2042] mb-2">
              1. የልጥፍ ዓይነት ይምረጡ *
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {KINDS.map((item) => {
                const active = kind === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setKind(item.key);
                      setMediaFile(null);
                      setCoverFile(null);
                      setErr('');
                    }}
                    className={`p-3 rounded-xl border-2 text-left transition ${
                      active
                        ? 'bg-[#0F2042] text-[#D4AF37] border-[#D4AF37] shadow-md'
                        : 'bg-white text-slate-800 border-slate-300 hover:border-[#0F2042]/50'
                    }`}
                  >
                    <div className="text-sm font-bold">{item.label}</div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        active ? 'text-slate-200' : 'text-slate-500'
                      }`}
                    >
                      {item.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-[#0F2042] mb-1">
              2. ርዕስ *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="የትምህርቱ ወይም የፖስተሩ ርዕስ"
              className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-300 focus:border-[#0F2042] outline-none text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-[#0F2042] mb-1">
              3. መግለጫ / ጽሑፍ
            </label>
            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="ዝርዝር ጽሑፍ እዚህ ይጻፉ..."
              className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-300 focus:border-[#0F2042] outline-none text-sm"
            />
          </div>

          {/* የፋይል መስቀያ ሳጥን */}
          {kind !== 'text' && (
            <div className="p-4 rounded-xl border-2 border-dashed border-[#0F2042]/40 bg-slate-50 space-y-3">
              <label className="block text-sm font-bold text-[#0F2042]">
                {kind === 'audio' ? '🎧 የድምፅ ፋይል ይምረጡ (MP3 / M4A) *' : '🖼️ ፎቶ / ፖስተር ይምረጡ *'}
              </label>
              <input
                type="file"
                accept={kind === 'audio' ? 'audio/*' : 'image/*'}
                onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
                className="block w-full text-sm text-slate-700 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-[#0F2042] file:text-[#D4AF37] file:font-bold"
              />
              {mediaFile && (
                <p className="text-xs font-semibold text-emerald-700">
                  ✅ የተመረጠ ፋይል፡ {mediaFile.name} ({Math.round(mediaFile.size / 1024)} KB)
                </p>
              )}

              {kind === 'audio' && (
                <div className="pt-2 border-t border-slate-200 space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">
                    🖼️ ለድምፅ ትምህርቱ ከቨር ፎቶ (አማራጭ)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-200 file:text-slate-800 file:font-semibold"
                  />
                  {coverFile && (
                    <p className="text-xs text-emerald-700">✅ ከቨር፡ {coverFile.name}</p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ተመልካች እና ማውረድ ፍቃድ */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ለማን ይታይ?
              </label>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border-2 border-slate-300 bg-white text-sm"
              >
                <option value="all">ለሁሉም አባላት</option>
                <option value="ordained">ዲቁና/ክህነት ላላቸው ብቻ</option>
                <option value="not_ordained">ዲቁና ለሌላቸው ብቻ</option>
              </select>
            </div>

            <div className="flex items-center">
              <label className="w-full flex items-center justify-between p-3 rounded-xl border-2 border-slate-300 bg-slate-50 cursor-pointer">
                <div>
                  <span className="text-xs font-bold text-[#0F2042] block">
                    ⬇️ ማውረድ / Offline ይፈቀድ?
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {allowDownload ? 'ON — አባላት ማውረድ ይችላሉ' : 'OFF — በአፑ ውስጥ ብቻ'}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={allowDownload}
                  onChange={(e) => setAllowDownload(e.target.checked)}
                  className="w-5 h-5 accent-[#0F2042]"
                />
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#0F2042] hover:bg-[#162d5c] text-[#D4AF37] font-bold shadow transition disabled:opacity-60"
          >
            {submitting ? 'በመጫን ላይ... እባክዎ ይጠብቁ' : '🚀 ልጥፉን አሁን ልቀቅ'}
          </button>
        </form>
      </main>

      <BottomNav isStaff={true} />
    </div>
  );
}
