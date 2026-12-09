'use client';
import { useEffect, useMemo, useState } from 'react';
import { createClient } from '../lib/supabase/client';
import { BUCKET, fileKind } from '../lib/media';

export default function MediaView({ path }) {
  const supabase = useMemo(() => createClient(), []);
  const [url, setUrl] = useState(null);
  const [err, setErr] = useState('');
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
  return (
    <a href={url} target="_blank" rel="noopener noreferrer"
      className="inline-block bg-amber-800 text-white rounded-lg px-4 py-2 text-sm">
      {kind === 'pdf' ? 'PDF ክፈት' : 'ፋይሉን ክፈት'}
    </a>
  );
}
