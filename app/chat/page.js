'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';
import { BUCKET } from '../../lib/media';
import BottomNav from '../../components/BottomNav';

const STAFF_ROLES = ['teacher', 'admin', 'main_admin'];

// ፎቶውን ከ200KB በታች በማሳነስ (Compress) ይልካል
async function compressImage(file) {
  const bitmap = await createImageBitmap(file);
  const maxW = 1024;
  const scale = bitmap.width > maxW ? maxW / bitmap.width : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  const blob = await new Promise((resolve) =>
    canvas.toBlob((b) => resolve(b), mime, 0.72)
  );
  return new File([blob], file.name, { type: mime });
}

function ChatImage({ path }) {
  const supabase = useMemo(() => createClient(), []);
  const [url, setUrl] = useState(null);

  useEffect(() => {
    let alive = true;
    supabase.storage
      .from(BUCKET)
      .createSignedUrl(path, 3600)
      .then(({ data }) => {
        if (alive && data?.signedUrl) setUrl(data.signedUrl);
      });
    return () => { alive = false; };
  }, [path, supabase]);

  if (!url) return <p className="text-[11px] opacity-70">ፎቶ በመጫን ላይ...</p>;
  return (
    <div className="space-y-1">
      <img src={url} alt="" className="max-h-60 rounded-xl object-cover" />
      <a
        href={url}
        download
        target="_blank"
        rel="noopener noreferrer"
        className="inline-block text-[10px] underline opacity-80"
      >
        ⬇️ ፎቶውን አውርድ
      </a>
    </div>
  );
}

export default function ChatPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const bottomRef = useRef(null);

  const [member, setMember] = useState(null);
  const [messages, setMessages] = useState([]);
  const [names, setNames] = useState({});
  const [text, setText] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState('');

  async function loadMessages() {
    const { data } = await supabase
      .from('chat_messages')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(100);

    if (!data) return;
    setMessages(data);

    const ids = [...new Set(data.map((m) => m.sender_id).filter(Boolean))];
    if (ids.length) {
      const { data: pub } = await supabase
        .from('members_public')
        .select('id, full_name, is_ordained')
        .in('id', ids);
      if (pub) {
        setNames(Object.fromEntries(pub.map((x) => [x.id, x])));
      }
    }
  }

  useEffect(() => {
    let alive = true;
    let timer = null;

    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace('/login');
        return;
      }
      const { data: m } = await supabase
        .from('members')
        .select('id, full_name, role, status')
        .eq('id', user.id)
        .maybeSingle();

      if (!alive) return;
      if (!m || m.status !== 'approved') {
        router.replace('/');
        return;
      }
      setMember(m);
      await loadMessages();
      timer = setInterval(loadMessages, 6000);
    }

    init();
    return () => {
      alive = false;
      if (timer) clearInterval(timer);
    };
  }, [supabase, router]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function onSend(e) {
    e.preventDefault();
    setErr('');
    if (!text.trim() && !imageFile) return;

    setSending(true);
    try {
      let imagePath = null;
      if (imageFile) {
        const compressed = await compressImage(imageFile);
        const ext = compressed.type === 'image/png' ? 'png' : 'jpg';
        const path = `chat/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from(BUCKET)
          .upload(path, compressed, { contentType: compressed.type });
        if (upErr) throw upErr;
        imagePath = path;
      }

      const { error: insErr } = await supabase.from('chat_messages').insert({
        sender_id: member.id,
        body: text.trim() || null,
        image_path: imagePath,
      });
      if (insErr) throw insErr;

      setText('');
      setImageFile(null);
      await loadMessages();
    } catch (error) {
      setErr(error.message || 'መልእክቱን መላክ አልተቻለም።');
    } finally {
      setSending(false);
    }
  }

  async function deleteMsg(id) {
    await supabase.from('chat_messages').delete().eq('id', id);
    await loadMessages();
  }

  if (!member) {
    return (
      <div className="min-h-screen bg-[#0F2042] flex items-center justify-center text-[#D4AF37] font-bold">
        በመጫን ላይ...
      </div>
    );
  }

  const isStaff = STAFF_ROLES.includes(member.role);

  return (
    <div className="min-h-screen bg-[#ece8dc] flex flex-col pb-32">
      <header className="bg-[#0F2042] text-white border-b-2 border-[#D4AF37] sticky top-0 z-30">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.back()}
              className="px-2.5 py-1 rounded-lg bg-white/10 text-[#D4AF37] font-bold text-sm"
            >
              ←
            </button>
            <div>
              <h1 className="text-base font-bold text-[#D4AF37]">የማኅበሩ መወያያ (Group Chat)</h1>
              <p className="text-[11px] text-slate-300">ውሉደ ያሬድ ዘ-ጃቴ</p>
            </div>
          </div>
          <img
            src="/logo.jpeg"
            alt=""
            className="w-9 h-9 rounded-full object-cover border border-[#D4AF37] bg-white"
          />
        </div>
      </header>

      <main className="max-w-3xl w-full mx-auto flex-1 px-3 py-4 space-y-2.5">
        {messages.length === 0 && (
          <p className="text-center text-xs text-slate-500 py-8">
            ገና ምንም መልእክት የለም። የመጀመሪያውን ሰላምታ ይላኩ!
          </p>
        )}

        {messages.map((m) => {
          const mine = m.sender_id === member.id;
          const sender = names[m.sender_id];
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 shadow-sm space-y-1 ${
                  mine
                    ? 'bg-[#0F2042] text-white rounded-br-sm'
                    : 'bg-white text-slate-900 border border-slate-200 rounded-bl-sm'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`text-[11px] font-bold ${
                      mine ? 'text-[#D4AF37]' : 'text-[#0F2042]'
                    }`}
                  >
                    {sender?.full_name || 'አባል'}
                    {sender?.is_ordained ? ' · ዲያቆን' : ''}
                  </span>
                  {(mine || isStaff) && (
                    <button
                      type="button"
                      onClick={() => deleteMsg(m.id)}
                      className="text-[10px] opacity-60 hover:opacity-100"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {m.image_path && <ChatImage path={m.image_path} />}
                {m.body && <p className="text-sm whitespace-pre-wrap break-words">{m.body}</p>}
                <p className="text-[10px] opacity-60 text-right">
                  {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </main>

      <form
        onSubmit={onSend}
        className="fixed bottom-14 inset-x-0 bg-white border-t border-slate-200 px-3 py-2 z-30"
      >
        <div className="max-w-3xl mx-auto space-y-1">
          {err && <p className="text-red-600 text-xs">{err}</p>}
          {imageFile && (
            <p className="text-[11px] text-[#0F2042] font-semibold">
              📷 የተመረጠ ፎቶ፦ {imageFile.name}{' '}
              <button type="button" onClick={() => setImageFile(null)} className="text-red-600 underline ml-2">
                አጥፋ
              </button>
            </p>
          )}
          <div className="flex items-center gap-2">
            <label className="px-2.5 py-2 rounded-xl bg-slate-100 text-slate-700 text-sm cursor-pointer shrink-0">
              📷
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              />
            </label>
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="መልእክት ይጻፉ..."
              className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
            />
            <button
              type="submit"
              disabled={sending}
              className="px-4 py-2 rounded-xl bg-[#0F2042] text-[#D4AF37] font-bold text-sm shrink-0 disabled:opacity-60"
            >
              {sending ? '...' : 'ላክ'}
            </button>
          </div>
        </div>
      </form>

      <BottomNav isStaff={isStaff} />
    </div>
  );
}
