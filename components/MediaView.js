'use client';
import { useEffect, useMemo, useState } from 'react';
import { createClient } from '../lib/supabase/client';
import { BUCKET, fileKind } from '../lib/media';
import {
  getOfflineObjectUrl,
  isCachedOffline,
  removeOfflineFile,
  saveFileOffline,
} from '../lib/offlineAudio';

export default function MediaView({ path }) {
  const supabase = useMemo(() => createClient(), []);
  const [url, setUrl] = useState(null);
  const [offline, setOffline] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showPdf, setShowPdf] = useState(false);
  const [err, setErr] = useState('');
  const kind = fileKind(path);

  useEffect(() => {
    let alive = true;
    let objectUrlToRevoke = null;

    async function load() {
      const cached = await isCachedOffline(path);
      if (cached) {
        const localUrl = await getOfflineObjectUrl(path);
        if (alive && localUrl) {
          objectUrlToRevoke = localUrl;
          setOffline(true);
          setUrl(localUrl);
          return;
        }
      }

      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
      if (!alive) return;
      if (error || !data) setErr('ፋይሉን ማምጣት አልተቻለም (ኢንተርኔት ያረጋግጡ)።');
      else setUrl(data.signedUrl);
    }

    load();
    return () => {
      alive = false;
      if (objectUrlToRevoke) URL.revokeObjectURL(objectUrlToRevoke);
    };
  }, [path, supabase]);

  async function toggleOffline() {
    setSaving(true);
    try {
      if (offline) {
        await removeOfflineFile(path);
        setOffline(false);
        const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
        if (data?.signedUrl) setUrl(data.signedUrl);
      } else {
        let fetchUrl = url;
        if (!fetchUrl || fetchUrl.startsWith('blob:')) {
          const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
          fetchUrl = data?.signedUrl;
        }
        if (fetchUrl) {
          await saveFileOffline(path, fetchUrl);
          const localUrl = await getOfflineObjectUrl(path);
          if (localUrl) setUrl(localUrl);
          setOffline(true);
        }
      }
    } catch {
      setErr('ለOffline ማስቀመጥ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  }

  if (err) return <p className="text-red-600 text-sm">{err}</p>;
  if (!url) return <p className="text-gray-500 text-sm">በመጫን ላይ...</p>;

  return (
    <div className="space-y-2">
      {kind === 'audio' && <audio controls preload="metadata" src={url} className="w-full" />}
      {kind === 'video' && <video controls preload="metadata" src={url} className="w-full rounded-lg" />}
      {kind === 'image' && <img src={url} alt="" className="w-full rounded-lg" />}

      {kind === 'pdf' && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowPdf(true)}
            className="bg-[#0F2042] text-[#D4AF37] rounded-lg px-4 py-2 text-xs font-bold"
          >
            📄 በአፑ ውስጥ ክፈት (PDF)
          </button>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="border border-slate-300 text-slate-700 rounded-lg px-3 py-2 text-xs font-semibold"
          >
            ውጭ ክፈት
          </a>
        </div>
      )}

      {kind !== 'audio' && kind !== 'video' && kind !== 'image' && kind !== 'pdf' && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block bg-[#0F2042] text-[#D4AF37] rounded-lg px-4 py-2 text-xs font-bold"
        >
          ፋይሉን ክፈት
        </a>
      )}

      {(kind === 'audio' || kind === 'pdf') && (
        <button
          type="button"
          onClick={toggleOffline}
          disabled={saving}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
            offline
              ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
              : 'bg-slate-100 text-[#0F2042] border-slate-300 hover:bg-slate-200'
          }`}
        >
          {saving
            ? 'በማስቀመጥ ላይ...'
            : offline
            ? '✓ Offline ተቀምጧል (ለማጥፋት ይጫኑ)'
            : '⬇️ ለOffline አስቀምጥ'}
        </button>
      )}

      {showPdf && (
        <div className="fixed inset-0 z-50 bg-black/75 flex flex-col">
          <div className="bg-[#0F2042] text-white px-4 py-3 flex items-center justify-between border-b border-[#D4AF37]">
            <span className="text-sm font-bold text-[#D4AF37]">የመጽሐፍ / PDF ማንበቢያ</span>
            <button
              type="button"
              onClick={() => setShowPdf(false)}
              className="px-3 py-1 rounded-lg bg-[#D4AF37] text-[#0F2042] text-xs font-bold"
            >
              ዝጋ ✕
            </button>
          </div>
          <iframe src={url} className="w-full flex-1 bg-white" title="PDF Viewer" />
        </div>
      )}
    </div>
  );
}
