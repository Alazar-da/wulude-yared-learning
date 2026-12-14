'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '../lib/supabase/client';

const AUDIO_CACHE = 'wy-offline-audio-v1';

function isImagePath(p = '') {
  return /\.(png|jpe?g|webp|gif|svg)$/i.test(p);
}

function isAudioPath(p = '') {
  return /\.(mp3|m4a|wav|ogg|aac|webm)$/i.test(p);
}

function fmtSec(s) {
  if (!Number.isFinite(s) || s < 0) return '0:00';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
}

export default function MediaView({
  path,
  coverPath = null,
  kind = '',
  title = '',
  allowDownload = false,
}) {
  const supabase = useMemo(() => createClient(), []);
  const audioRef = useRef(null);

  const [url, setUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [offlineSaved, setOfflineSaved] = useState(false);
  const [savingOffline, setSavingOffline] = useState(false);

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);

  const isAudio = kind === 'audio' || kind === 'podcast' || isAudioPath(path || '');
  const isImage = !isAudio && (kind === 'photo' || kind === 'poster' || isImagePath(path || ''));

  useEffect(() => {
    let active = true;
    (async () => {
      if (!path) return;

      // 1. Offline Cache API ውስጥ ካለ መጀመሪያ ከዚያ እንፈልግ
      if (isAudio && typeof window !== 'undefined' && 'caches' in window) {
        try {
          const cache = await window.caches.open(AUDIO_CACHE);
          const cached = await cache.match(`/offline-audio/${encodeURIComponent(path)}`);
          if (cached && active) {
            const blob = await cached.blob();
            setUrl(URL.createObjectURL(blob));
            setOfflineSaved(true);
          }
        } catch {
          // ignore
        }
      }

      // 2. ኦንላይን ከሆነ Signed URL እናመጣለን
      if (typeof window !== 'undefined' && window.navigator.onLine) {
        try {
          const { data } = await supabase.storage.from('media').createSignedUrl(path, 3600);
          if (data?.signedUrl && active) {
            setUrl((prev) => prev || data.signedUrl);
          }
        } catch {
          // ignore
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [path, isAudio, supabase]);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!coverPath) return;
      if (typeof window !== 'undefined' && !window.navigator.onLine) return;
      try {
        const { data } = await supabase.storage.from('media').createSignedUrl(coverPath, 3600);
        if (data?.signedUrl && active) setCoverUrl(data.signedUrl);
      } catch {
        // ignore
      }
    })();
    return () => {
      active = false;
    };
  }, [coverPath, supabase]);

  async function handleSaveOffline() {
    if (!url || !path || savingOffline) return;
    setSavingOffline(true);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('Download failed');
      const cache = await window.caches.open(AUDIO_CACHE);
      await cache.put(`/offline-audio/${encodeURIComponent(path)}`, res);
      setOfflineSaved(true);
    } catch {
      // ignore
    } finally {
      setSavingOffline(false);
    }
  }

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
    el.currentTime = Math.max(0, Math.min(el.duration || 99999, el.currentTime + delta));
  }

  function cycleSpeed() {
    const speeds = [1, 1.25, 1.5, 2];
    const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
    setSpeed(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  }

  if (!path && !coverPath) return null;

  if (isAudio) {
    return (
      <div
        onContextMenu={(e) => {
          if (!allowDownload) e.preventDefault();
        }}
        className="rounded-xl border border-[#D4AF37]/50 bg-[#0F2042]/5 p-3 space-y-2.5"
      >
        {coverUrl && (
          <img
            src={coverUrl}
            alt={title || 'የትምህርት ፎቶ'}
            className="w-full max-h-52 object-cover rounded-lg border border-slate-200"
          />
        )}

        {url ? (
          <>
            <audio
              ref={audioRef}
              src={url}
              onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
              onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
              onEnded={() => setPlaying(false)}
              preload="metadata"
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => skip(-5)}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-[#0F2042] active:scale-95"
              >
                -5s
              </button>

              <button
                type="button"
                onClick={togglePlay}
                className="flex-1 py-2 px-3 rounded-xl bg-[#0F2042] text-[#D4AF37] text-xs font-bold shadow active:scale-95"
              >
                {playing ? '⏸️ አቁም' : '▶️ አጫውት'}
              </button>

              <button
                type="button"
                onClick={() => skip(5)}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-[#0F2042] active:scale-95"
              >
                +5s
              </button>

              <button
                type="button"
                onClick={cycleSpeed}
                className="px-2.5 py-1.5 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37] text-xs font-bold text-[#0F2042]"
              >
                {speed}x
              </button>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-600">
              <span>{fmtSec(currentTime)}</span>
              <input
                type="range"
                min={0}
                max={duration || 100}
                value={currentTime}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (audioRef.current) audioRef.current.currentTime = v;
                  setCurrentTime(v);
                }}
                className="flex-1 accent-[#0F2042]"
              />
              <span>{fmtSec(duration)}</span>
            </div>

            <div className="flex items-center justify-between pt-1">
              {allowDownload ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveOffline}
                    disabled={savingOffline || offlineSaved}
                    className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold disabled:opacity-70"
                  >
                    {offlineSaved
                      ? '✅ Offline ተቀምጧል'
                      : savingOffline
                      ? 'በማስቀመጥ ላይ...'
                      : '⬇️ Offline አስቀምጥ'}
                  </button>
                  <a
                    href={url}
                    download={title || 'lesson.mp3'}
                    className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-slate-700"
                  >
                    ፋይል አውርድ
                  </a>
                </div>
              ) : (
                <span className="text-[11px] text-slate-500">
                  🔒 በመተግበሪያው ውስጥ ብቻ የሚደመጥ
                </span>
              )}
            </div>
          </>
        ) : (
          <p className="text-xs text-slate-500 py-2 text-center">
            📡 ድምፁን ለመስማት ኢንተርኔት ያስፈልጋል (አንዴ Offline ካስቀመጡት ያለ ኢንተርኔት ይሰራል)
          </p>
        )}
      </div>
    );
  }

  if (isImage) {
    if (!url) return null;
    return (
      <div
        onContextMenu={(e) => {
          if (!allowDownload) e.preventDefault();
        }}
        className="space-y-1.5"
      >
        <img
          src={url}
          alt={title || 'ምስል'}
          className="w-full max-h-96 object-cover rounded-xl border border-slate-200"
        />
        {allowDownload && (
          <a
            href={url}
            download={title || 'image.jpg'}
            className="inline-block text-xs font-semibold text-[#0F2042] underline"
          >
            ⬇️ ፎቶውን አውርድ
          </a>
        )}
      </div>
    );
  }

  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 text-[#0F2042] text-xs font-semibold border border-slate-300"
    >
      📎 ፋይል ክፈት
    </a>
  );
}
