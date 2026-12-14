'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '../lib/supabase/client';
import { BUCKET, fileKind } from '../lib/media';
import {
  getOfflineObjectUrl,
  isCachedOffline,
  removeOfflineFile,
  saveFileOffline,
} from '../lib/offlineAudio';

const SPEEDS = [1, 1.25, 1.5, 2];

function fmtTime(sec) {
  if (!sec || Number.isNaN(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function MediaView({ path, allowDownload = false }) {
  const supabase = useMemo(() => createClient(), []);
  const audioRef = useRef(null);

  const [url, setUrl] = useState(null);
  const [offline, setOffline] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showPdf, setShowPdf] = useState(false);
  const [err, setErr] = useState('');

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speedIdx, setSpeedIdx] = useState(0);

  const kind = fileKind(path);

  useEffect(() => {
    let alive = true;
    let objectUrlToRevoke = null;

    async function load() {
      if (allowDownload) {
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
  }, [path, allowDownload, supabase]);

  function togglePlay() {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setPlaying(true);
    } else {
      el.pause();
      setPlaying(false);
    }
  }

  function skip(delta) {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, Math.min(el.duration || 0, el.currentTime + delta));
  }

  function cycleSpeed() {
    const next = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(next);
    if (audioRef.current) {
      audioRef.current.playbackRate = SPEEDS[next];
    }
  }

  async function toggleOffline() {
    if (!allowDownload) return;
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

  if (err) return <p className="text-red-600 text-xs">{err}</p>;
  if (!url) return <p className="text-slate-400 text-xs">በመጫን ላይ...</p>;

  return (
    <div
      className="space-y-2"
      onContextMenu={!allowDownload ? (e) => e.preventDefault() : undefined}
    >
      {kind === 'audio' && (
        <div className="bg-[#0F2042] text-white rounded-xl p-3 border border-[#D4AF37]/50 space-y-2">
          <audio
            ref={audioRef}
            src={url}
            preload="metadata"
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
            onEnded={() => setPlaying(false)}
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              className="w-9 h-9 rounded-full bg-[#D4AF37] text-[#0F2042] font-bold flex items-center justify-center shrink-0 shadow"
            >
              {playing ? '⏸' : '▶'}
            </button>

            <button
              type="button"
              onClick={() => skip(-5)}
              className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold"
            >
              -5s
            </button>

            <input
              type="range"
              min={0}
              max={duration || 0}
              value={currentTime}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (audioRef.current) audioRef.current.currentTime = v;
                setCurrentTime(v);
              }}
              className="w-full accent-[#D4AF37] h-1.5 cursor-pointer"
            />

            <button
              type="button"
              onClick={() => skip(5)}
              className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold"
            >
              +5s
            </button>

            <button
              type="button"
              onClick={cycleSpeed}
              className="px-2 py-1 rounded-lg bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/40 text-[11px] font-bold shrink-0"
            >
              {SPEEDS[speedIdx]}x
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-300 px-1">
            <span>{fmtTime(currentTime)}</span>
            <span>{fmtTime(duration)}</span>
          </div>
        </div>
      )}

      {kind === 'video' && (
        <video
          controls
          controlsList={!allowDownload ? 'nodownload' : undefined}
          preload="metadata"
          src={url}
          className="w-full rounded-xl"
        />
      )}

      {kind === 'image' && (
        <img
          src={url}
          alt=""
          draggable={allowDownload}
          className={`w-full rounded-xl ${!allowDownload ? 'select-none' : ''}`}
        />
      )}

      {kind === 'pdf' && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowPdf(true)}
            className="bg-[#0F2042] text-[#D4AF37] rounded-xl px-4 py-2 text-xs font-bold shadow-sm"
          >
            📄 በአፑ ውስጥ ክፈት (PDF)
          </button>
          {allowDownload && (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="border border-slate-300 text-slate-700 rounded-xl px-3 py-2 text-xs font-semibold"
            >
              ውጭ ክፈት / አውርድ
            </a>
          )}
        </div>
      )}

      {allowDownload && (kind === 'audio' || kind === 'pdf' || kind === 'image') && (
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
            ? '✓ Offline ተቀምጧል (አጥፋ)'
            : '⬇️ ለOffline አስቀምጥ'}
        </button>
      )}

      {!allowDownload && (kind === 'audio' || kind === 'pdf') && (
        <p className="text-[11px] text-slate-400">🔒 በአፑ ውስጥ ብቻ የሚዳመጥ/የሚታይ</p>
      )}

      {showPdf && (
        <div className="fixed inset-0 z-50 bg-black/80 flex flex-col">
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
