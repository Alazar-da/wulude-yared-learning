'use client';
import { useEffect, useMemo, useState } from 'react';
import { createClient } from '../lib/supabase/client';
import { BUCKET, fileKind } from '../lib/media';

export default function MediaView({ path }) {
  const supabase = useMemo(() => createClient(), []);
  const [url, setUrl] = useState(null);
  const [err, setErr] = useState('');
  const [pdfOpen, setPdfOpen] = useState(false);
  const kind = fileKind(path);

  useEffect(() => {
    let alive = true;
    supabase.storage.from(BUCKET).createSignedUrl(path, 3600).then(({ data, error }) => {
      if (!alive) return;
      if (error || !data) setErr('ፋይሉን ማምጣት አልተቻለም።');
      else setUrl(data.signedUrl);
    });
    return () => { alive = false; };
  }, [path, supabase]);

  if (err) return <p className="text-red-600 text-sm">{err}</p>;
  if (!url) return <p className="text-gray-500 text-sm">በመጫን ላይ...</p>;

  if (kind === 'audio') return <audio controls preload="none" src={url} className="w-full" />;
  if (kind === 'video') return <video controls preload="metadata" src={url} className="w-full rounded-lg" />;
  if (kind === 'image') return <img src={url} alt="" className="w-full rounded-lg" />;

  if (kind === 'pdf') {
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPdfOpen(true)}
            className="bg-amber-800 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-amber-900"
          >
            📖 PDF እዚሁ አንብብ
          </button>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="border border-gray-300 text-gray-700 rounded-lg px-3 py-2 text-sm"
          >
            አውርድ
          </a>
        </div>

        {pdfOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 flex flex-col">
            <div className="flex items-center justify-between bg-amber-900 text-white px-4 py-3">
              <span className="text-sm font-semibold">PDF ማንበቢያ</span>
              <div className="flex items-center gap-3">
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs underline text-amber-200"
                >
                  አውርድ
                </a>
                <button
                  type="button"
                  onClick={() => setPdfOpen(false)}
                  className="bg-white/20 hover:bg-white/30 rounded-lg px-3 py-1 text-sm"
                >
                  ✕ ዝጋ
                </button>
              </div>
            </div>
            <iframe
              src={`${url}#toolbar=0&navpanes=0`}
              title="PDF Viewer"
              className="flex-1 w-full bg-white"
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <a href={url} target="_blank" rel="noopener noreferrer"
      className="inline-block bg-amber-800 text-white rounded-lg px-4 py-2 text-sm">
      ፋይሉን ክፈት
    </a>
  );
}
