'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '../../lib/supabase/client';
import { loadCache, saveCache } from '../../lib/offlineCache';
import { formatEthiopianDate } from '../../lib/ethiopianDate';
import PageHeader from '../../components/PageHeader';
import BottomNav from '../../components/BottomNav';

async function compressChatImage(file) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const maxDim = 1080;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const r = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * r);
        height = Math.round(height * r);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(url);
          resolve(blob || file);
        },
        'image/jpeg',
        0.72
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

function ChatMedia({ imagePath, audioPath }) {
  const supabase = useMemo(() => createClient(), []);
  const [imgUrl, setImgUrl] = useState('');
  const [audioUrl, setAudioUrl] = useState('');

  useEffect(() => {
    let active = true;
    if (typeof window !== 'undefined' && !window.navigator.onLine) return;
    (async () => {
      if (imagePath) {
        const { data } = await supabase.storage.from('media').createSignedUrl(imagePath, 3600);
        if (data?.signedUrl && active) setImgUrl(data.signedUrl);
      }
      if (audioPath) {
        const { data } = await supabase.storage.from('media').createSignedUrl(audioPath, 3600);
        if (data?.signedUrl && active) setAudioUrl(data.signedUrl);
      }
    })();
    return () => {
      active = false;
    };
  }, [imagePath, audioPath, supabase]);

  return (
    <div className="space-y-1.5 mt-1">
      {imgUrl && (
        <div>
          <img
            src={imgUrl}
            alt="የመወያያ ፎቶ"
            className="max-h-60 rounded-xl border border-slate-200 object-cover"
          />
          <a
            href={imgUrl}
            download="chat-image.jpg"
            className="inline-block text-[10px] underline mt-0.5 opacity-80"
          >
            ⬇️ አውርድ
          </a>
        </div>
      )}
      {audioUrl && (
        <audio controls src={audioUrl} className="w-full max-w-[240px] h-9" />
      )}
    </div>
  );
}

export default function ChatPage() {
  const supabase = useMemo(() => createClient(), []);
  const bottomRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);

  const [me, setMe] = useState(() => loadCache('home_member', null));
  const [messages, setMessages] = useState(() => loadCache('chat_messages', []));
  const [profiles, setProfiles] = useState(() => loadCache('chat_profiles', {}));
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [err, setErr] = useState('');

  async function fetchMessages() {
    if (typeof window !== 'undefined' && !window.navigator.onLine) return;
    const { data: msgs, error: mErr } = await supabase
      .from('chat_messages')
      .select('id, sender_id, body, image_path, audio_path, created_at')
      .order('created_at', { ascending: true })
      .limit(80);

    if (mErr) {
      setErr(mErr.message);
      return;
    }

    if (msgs) {
      setMessages(msgs);
      saveCache('chat_messages', msgs);
    }

    const { data: pubs } = await supabase
      .from('members_public')
      .select('id, full_name, role');
    if (pubs) {
      const map = {};
      pubs.forEach((p) => {
        map[p.id] = p;
      });
      setProfiles(map);
      saveCache('chat_profiles', map);
    }
  }

  useEffect(() => {
    let channel = null;

    (async () => {
      if (typeof window !== 'undefined' && !window.navigator.onLine) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: m } = await supabase
          .from('members')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();
        if (m) {
          setMe(m);
          saveCache('home_member', m);
        }
      }
      await fetchMessages();

      channel = supabase
        .channel('public:chat_messages')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'chat_messages' },
          () => {
            fetchMessages();
          }
        )
        .subscribe();
    })();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [supabase]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function sendText(e) {
    e.preventDefault();
    setErr('');
    const clean = text.trim();
    if (!clean || !me?.id) return;
    if (typeof window !== 'undefined' && !window.navigator.onLine) {
      setErr('መልዕክት ለመላክ ኢንተርኔት ያስፈልጋል።');
      return;
    }

    setSending(true);
    const { data, error: insErr } = await supabase
      .from('chat_messages')
      .insert({
        sender_id: me.id,
        body: clean,
      })
      .select('id, sender_id, body, image_path, audio_path, created_at')
      .single();

    if (insErr) {
      setErr(insErr.message || 'መልዕክት መላክ አልተቻለም።');
      setSending(false);
      return;
    }

    setText('');
    if (data) {
      const next = [...messages, data];
      setMessages(next);
      saveCache('chat_messages', next);
    }
    setSending(false);
  }

  async function handleImagePick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    setMenuOpen(false);
    if (!file || !me?.id) return;
    setErr('');
    setSending(true);
    try {
      const compressed = await compressChatImage(file);
      const path = `chat/${me.id}/${Date.now()}.jpg`;
      const { error: upErr } = await supabase.storage
        .from('media')
        .upload(path, compressed, { contentType: 'image/jpeg' });
      if (upErr) throw upErr;

      const { data, error: insErr } = await supabase
        .from('chat_messages')
        .insert({
          sender_id: me.id,
          body: text.trim() || '📷 ፎቶ',
          image_path: path,
        })
        .select('id, sender_id, body, image_path, audio_path, created_at')
        .single();
      if (insErr) throw insErr;

      setText('');
      if (data) {
        const next = [...messages, data];
        setMessages(next);
        saveCache('chat_messages', next);
      }
    } catch (error) {
      setErr(error?.message || 'ፎቶ መላክ አልተቻለም።');
    } finally {
      setSending(false);
    }
  }

  async function handleAudioPick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    setMenuOpen(false);
    if (!file || !me?.id) return;
    setErr('');
    setSending(true);
    try {
      const ext = file.name.split('.').pop() || 'mp3';
      const path = `chat/${me.id}/audio_${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from('media').upload(path, file);
      if (upErr) throw upErr;

      const { data, error: insErr } = await supabase
        .from('chat_messages')
        .insert({
          sender_id: me.id,
          body: '🎧 የድምፅ መልዕክት',
          audio_path: path,
        })
        .select('id, sender_id, body, image_path, audio_path, created_at')
        .single();
      if (insErr) throw insErr;

      if (data) {
        const next = [...messages, data];
        setMessages(next);
        saveCache('chat_messages', next);
      }
    } catch (error) {
      setErr(error?.message || 'ድምፅ መላክ አልተቻለም።');
    } finally {
      setSending(false);
    }
  }

  async function toggleVoiceRecord() {
    setErr('');
    setMenuOpen(false);
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        if (!blob.size || !me?.id) return;
        setSending(true);
        try {
          const path = `chat/${me.id}/voice_${Date.now()}.webm`;
          const { error: upErr } = await supabase.storage
            .from('media')
            .upload(path, blob, { contentType: 'audio/webm' });
          if (upErr) throw upErr;

          const { data, error: insErr } = await supabase
            .from('chat_messages')
            .insert({
              sender_id: me.id,
              body: '🎤 የድምፅ መልዕክት',
              audio_path: path,
            })
            .select('id, sender_id, body, image_path, audio_path, created_at')
            .single();
          if (insErr) throw insErr;

          if (data) {
            const next = [...messages, data];
            setMessages(next);
            saveCache('chat_messages', next);
          }
        } catch (error) {
          setErr(error?.message || 'የድምፅ መልዕክት መላክ አልተቻለም።');
        } finally {
          setSending(false);
        }
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setErr('ማይክሮፎን መክፈት አልተቻለም (ፈቃድ ይስጡ ወይም የድምፅ ፋይል ይጠቀሙ)።');
    }
  }

  async function handleDelete(msgId) {
    const { error: delErr } = await supabase.from('chat_messages').delete().eq('id', msgId);
    if (!delErr) {
      const next = messages.filter((m) => m.id !== msgId);
      setMessages(next);
      saveCache('chat_messages', next);
    }
  }

  const isStaff = ['admin', 'main_admin', 'staff', 'teacher'].includes(me?.role);

  return (
    <div className="min-h-screen bg-[#ece8dd] flex flex-col pb-32">
      <PageHeader
        title="የማኅበሩ መወያያ"
        subtitle="ለሁሉም የማኅበሩ አባላት ክፍት"
      />

      {err && (
        <div className="max-w-3xl mx-auto w-full px-3 pt-2">
          <div className="p-2.5 rounded-xl bg-red-50 border border-red-300 text-red-700 text-xs">
            ⚠️ {err}
          </div>
        </div>
      )}

      <main className="flex-1 max-w-3xl w-full mx-auto p-3 space-y-2.5 overflow-y-auto">
        {messages.length === 0 ? (
          <div className="bg-white/80 rounded-2xl p-6 text-center text-sm text-slate-500 mt-6">
            ገና መልዕክት የለም። የመጀመሪያውን ሰላምታ ይላኩ!
          </div>
        ) : (
          messages.map((m) => {
            const isMine = m.sender_id === me?.id;
            const sender = profiles[m.sender_id];
            return (
              <div
                key={m.id}
                className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2 shadow-sm ${
                    isMine
                      ? 'bg-[#0F2042] text-white rounded-br-sm'
                      : 'bg-white text-slate-900 border border-slate-200 rounded-bl-sm'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 mb-0.5">
                    <span
                      className={`text-[11px] font-bold ${
                        isMine ? 'text-[#D4AF37]' : 'text-[#0F2042]'
                      }`}
                    >
                      {sender?.full_name || 'አባል'}
                    </span>
                    {(isMine || isStaff) && (
                      <button
                        type="button"
                        onClick={() => handleDelete(m.id)}
                        className="text-[10px] opacity-60 hover:opacity-100"
                      >
                        🗑️
                      </button>
                    )}
                  </div>

                  {m.body && (
                    <p className="text-sm whitespace-pre-wrap break-words">{m.body}</p>
                  )}

                  {(m.image_path || m.audio_path) && (
                    <ChatMedia imagePath={m.image_path} audioPath={m.audio_path} />
                  )}

                  <p
                    className={`text-[9px] mt-1 text-right ${
                      isMine ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  >
                    {formatEthiopianDate(m.created_at, false)}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </main>

      {/* ከላይ ወደ ታች አማራጮች ሜኑ (+ ሲነካ) */}
      {menuOpen && (
        <div className="fixed bottom-[114px] left-3 z-40 bg-white border-2 border-[#D4AF37] rounded-2xl shadow-xl p-2 space-y-1.5 w-48">
          <label className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-100 text-xs font-bold text-[#0F2042] cursor-pointer">
            <span>📷</span>
            <span>ፎቶ ላክ</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleImagePick}
              disabled={sending}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={toggleVoiceRecord}
            disabled={sending}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-100 text-xs font-bold text-[#0F2042] text-left"
          >
            <span>🎤</span>
            <span>ድምፅ ቅዳ</span>
          </button>

          <label className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-100 text-xs font-bold text-[#0F2042] cursor-pointer">
            <span>📎</span>
            <span>የድምፅ ፋይል ላክ</span>
            <input
              type="file"
              accept="audio/*"
              onChange={handleAudioPick}
              disabled={sending}
              className="hidden"
            />
          </label>
        </div>
      )}

      {/* መልዕክት መላኪያ ባር */}
      <form
        onSubmit={sendText}
        className="fixed bottom-[60px] inset-x-0 z-30 bg-white border-t border-slate-300 px-2.5 py-2"
      >
        <div className="max-w-3xl mx-auto flex items-center gap-2">
          {recording ? (
            <button
              type="button"
              onClick={toggleVoiceRecord}
              className="px-3 py-2 rounded-full bg-red-600 text-white text-xs font-bold animate-pulse shrink-0"
            >
              ⏹️ አቁምና ላክ
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              disabled={sending}
              className="w-9 h-9 rounded-full bg-slate-100 border-2 border-slate-300 flex items-center justify-center text-lg font-bold text-[#0F2042] shrink-0"
            >
              {menuOpen ? '✕' : '+'}
            </button>
          )}

          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={recording ? 'ድምፅ እየተቀዳ ነው...' : 'መልዕክት ይጻፉ...'}
            disabled={sending || recording}
            className="flex-1 min-w-0 px-3.5 py-2 rounded-full border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
          />

          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="px-4 py-2 rounded-full bg-[#0F2042] text-[#D4AF37] text-xs font-bold disabled:opacity-50 shrink-0 shadow"
          >
            {sending ? '...' : '➤ ላክ'}
          </button>
        </div>
      </form>

      <BottomNav isStaff={isStaff} />
    </div>
  );
}
