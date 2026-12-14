'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase/client';
import { loadCache, saveCache, clearAllCache } from '../../lib/offlineCache';
import PageHeader from '../../components/PageHeader';
import BottomNav from '../../components/BottomNav';

const ABINET_OPTIONS = [
  'ገና አልጀመርኩም',
  'ንባብ ቤት',
  'ዜማ ቤት',
  'ቅኔ ቤት',
  'ትርጓሜ (መጻሕፍት) ቤት',
];

async function compressAvatar(file) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const maxDim = 512;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(url);
          resolve(blob || file);
        },
        'image/jpeg',
        0.8
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

export default function ProfilePage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [member, setMember] = useState(() => loadCache('profile_self', null));
  const [avatarUrl, setAvatarUrl] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Editable form state
  const [form, setForm] = useState({
    full_name: '',
    christian_name: '',
    phone: '',
    telegram: '',
    parish: '',
    is_ordained: false,
    status_type: 'student',
    school_level: '',
    work_field: '',
    talent: '',
    sefer: '',
    deacon_year: '',
    abinet_school: 'ገና አልጀመርኩም',
    is_sunday_school: false,
    service_role: '',
    spiritual_father: '',
    bio: '',
  });

  function syncFormFromMember(m) {
    if (!m) return;
    setForm({
      full_name: m.full_name || '',
      christian_name: m.christian_name || '',
      phone: m.phone || '',
      telegram: m.telegram || '',
      parish: m.parish || '',
      is_ordained: !!m.is_ordained,
      status_type: m.status_type || (m.employed ? 'worker' : 'student'),
      school_level: m.school_level || '',
      work_field: m.work_field || '',
      talent: m.talent || m.interests || '',
      sefer: m.sefer || '',
      deacon_year: m.deacon_year ? String(m.deacon_year) : '',
      abinet_school: m.abinet_school || 'ገና አልጀመርኩም',
      is_sunday_school: !!m.is_sunday_school,
      service_role: m.service_role || '',
      spiritual_father: m.spiritual_father || '',
      bio: m.bio || '',
    });
  }

  useEffect(() => {
    if (member) syncFormFromMember(member);
    (async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const { data: m } = await supabase
          .from('members')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();

        if (m) {
          setMember(m);
          saveCache('profile_self', m);
          syncFormFromMember(m);
          if (m.avatar_path) {
            const { data: signed } = await supabase.storage
              .from('media')
              .createSignedUrl(m.avatar_path, 3600);
            if (signed?.signedUrl) setAvatarUrl(signed.signedUrl);
          }
        }
      } catch {
        // Offline: cached profile stays visible
      }
    })();
  }, [supabase]);

  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0];
    if (!file || !member) return;
    setErr('');
    setMsg('');
    setUploadingPhoto(true);
    try {
      const compressed = await compressAvatar(file);
      const path = `avatars/${member.id}/avatar_${Date.now()}.jpg`;
      const { error: upErr } = await supabase.storage
        .from('media')
        .upload(path, compressed, { upsert: true, contentType: 'image/jpeg' });
      if (upErr) throw upErr;

      const { error: updErr } = await supabase
        .from('members')
        .update({ avatar_path: path })
        .eq('id', member.id);
      if (updErr) throw updErr;

      const updated = { ...member, avatar_path: path };
      setMember(updated);
      saveCache('profile_self', updated);

      const { data: signed } = await supabase.storage
        .from('media')
        .createSignedUrl(path, 3600);
      if (signed?.signedUrl) setAvatarUrl(signed.signedUrl);
      setMsg('የፕሮፋይል ፎቶዎ ተቀይሯል!');
    } catch (error) {
      setErr(error?.message || 'ፎቶ መስቀል አልተቻለም። ኢንተርኔትዎን ያረጋግጡ።');
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!member) return;
    setErr('');
    setMsg('');
    setSaving(true);

    const payload = {
      full_name: form.full_name.trim(),
      christian_name: form.christian_name.trim() || null,
      phone: form.phone.trim(),
      telegram: form.telegram.trim() || null,
      parish: form.parish.trim() || null,
      is_ordained: form.is_ordained,
      status_type: form.status_type,
      employed: form.status_type === 'worker',
      school_level: form.status_type === 'student' ? form.school_level.trim() || null : null,
      work_field: form.status_type === 'worker' ? form.work_field.trim() || null : null,
      talent: form.talent.trim() || null,
      interests: form.talent.trim() || null,
      sefer: form.sefer.trim() || null,
      deacon_year: form.deacon_year ? Number(form.deacon_year) : null,
      abinet_school: form.abinet_school || null,
      is_sunday_school: form.is_sunday_school,
      service_role: form.service_role.trim() || null,
      spiritual_father: form.spiritual_father.trim() || null,
      bio: form.bio.trim() || null,
    };

    const { data: updated, error: updErr } = await supabase
      .from('members')
      .update(payload)
      .eq('id', member.id)
      .select('*')
      .single();

    if (updErr) {
      setErr(updErr.message || 'ማስተካከል አልተቻለም።');
      setSaving(false);
      return;
    }

    setMember(updated);
    saveCache('profile_self', updated);
    setEditing(false);
    setSaving(false);
    setMsg('መረጃዎ በትክክል ተዘምኗል!');
  }

  async function handleLogout() {
    clearAllCache();
    await supabase.auth.signOut();
    router.replace('/login');
  }

  const isStaff = ['admin', 'main_admin', 'staff', 'teacher'].includes(member?.role);

  return (
    <div className="min-h-screen bg-[#f6f4ee] pb-24">
      <PageHeader
        title="የግል መገለጫ (Profile)"
        subtitle={member?.full_name || 'መረጃዎን ይመልከቱና ያስተካክሉ'}
        right={
          <button
            type="button"
            onClick={() => {
              setEditing((v) => !v);
              setMsg('');
              setErr('');
            }}
            className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#0F2042] text-xs font-bold shadow"
          >
            {editing ? '✕ ተው' : '✏️ አስተካክል'}
          </button>
        }
      />

      <main className="max-w-3xl mx-auto p-4 space-y-4">
        {msg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
            ✅ {msg}
          </div>
        )}
        {err && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
            ⚠️ {err}
          </div>
        )}

        {/* የፕሮፋይል ፎቶ እና ዋና መለያ */}
        <div className="bg-white rounded-2xl border border-[#D4AF37]/40 p-5 shadow-sm flex flex-col sm:flex-row items-center gap-4">
          <div className="relative">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={member?.full_name || 'Profile'}
                className="w-24 h-24 rounded-full object-cover border-4 border-[#D4AF37] shadow"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-[#0F2042] text-[#D4AF37] flex items-center justify-center text-3xl font-bold border-4 border-[#D4AF37]">
                {(member?.full_name || 'አ').charAt(0)}
              </div>
            )}
            <label className="absolute -bottom-1 -right-1 bg-[#0F2042] text-[#D4AF37] w-8 h-8 rounded-full flex items-center justify-center border-2 border-white shadow cursor-pointer text-sm">
              {uploadingPhoto ? '⏳' : '📷'}
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                disabled={uploadingPhoto}
                className="hidden"
              />
            </label>
          </div>

          <div className="text-center sm:text-left flex-1 min-w-0">
            <h2 className="text-lg font-bold text-[#0F2042] truncate">
              {member?.full_name || '—'}
            </h2>
            {member?.christian_name && (
              <p className="text-xs text-slate-600">የክርስትና ስም፡ {member.christian_name}</p>
            )}
            <p className="text-xs text-slate-500 mt-0.5">{member?.email || ''}</p>
            <div className="mt-2 flex flex-wrap justify-center sm:justify-start gap-1.5">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  member?.status === 'approved'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {member?.status === 'approved' ? '✅ የጸደቀ አባል' : '⏳ ማጽደቂያ በመጠባበቅ ላይ'}
              </span>
              {member?.is_ordained && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#0F2042] text-[#D4AF37]">
                  ዲቁና / ክህነት
                </span>
              )}
              {member?.age != null && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
                  ዕድሜ፡ {member.age}
                </span>
              )}
            </div>
          </div>
        </div>

        {!editing ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3 text-sm">
            <h3 className="font-bold text-[#0F2042] border-b pb-2">ዝርዝር መረጃ</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><span className="text-slate-500 text-xs block">ስልክ</span><b>{member?.phone || '—'}</b></div>
              <div><span className="text-slate-500 text-xs block">ቴሌግራም</span><b>{member?.telegram || '—'}</b></div>
              <div><span className="text-slate-500 text-xs block">ደብር</span><b>{member?.parish || '—'}</b></div>
              <div><span className="text-slate-500 text-xs block">ሰፈር / አድራሻ</span><b>{member?.sefer || '—'}</b></div>
              <div>
                <span className="text-slate-500 text-xs block">የትምህርት / የሥራ ሁኔታ</span>
                <b>
                  {member?.status_type === 'worker' || member?.employed
                    ? `ሠራተኛ (${member?.work_field || 'አልተገለጸም'})`
                    : `ተማሪ (${member?.school_level || 'አልተገለጸም'})`}
                </b>
              </div>
              <div><span className="text-slate-500 text-xs block">ልዩ ተሰጥኦ</span><b>{member?.talent || member?.interests || '—'}</b></div>
              <div><span className="text-slate-500 text-xs block">የአብነት ትምህርት (4ቱ ቤቶች)</span><b>{member?.abinet_school || '—'}</b></div>
              <div><span className="text-slate-500 text-xs block">ዲቁና የተቀበሉበት ዓመት</span><b>{member?.deacon_year || '—'}</b></div>
              <div><span className="text-slate-500 text-xs block">የአገልግሎት ክፍል</span><b>{member?.service_role || '—'}</b></div>
              <div><span className="text-slate-500 text-xs block">የንስሐ አባት</span><b>{member?.spiritual_father || '—'}</b></div>
              <div><span className="text-slate-500 text-xs block">ሰንበት ተማሪ?</span><b>{member?.is_sunday_school ? 'አዎ' : 'አይደለሁም'}</b></div>
            </div>
            {member?.bio && (
              <div className="pt-2 border-t">
                <span className="text-slate-500 text-xs block">አጭር መግለጫ</span>
                <p className="text-slate-800 mt-0.5">{member.bio}</p>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSave} className="bg-white rounded-2xl border border-[#D4AF37]/60 p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-[#0F2042] border-b pb-2">መረጃ ማስተካከያ</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ሙሉ ስም (ዓለማዊ) *</label>
                <input
                  type="text"
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">የክርስትና ስም</label>
                <input
                  type="text"
                  value={form.christian_name}
                  onChange={(e) => setForm({ ...form, christian_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ስልክ *</label>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ቴሌግራም (@username)</label>
                <input
                  type="text"
                  value={form.telegram}
                  onChange={(e) => setForm({ ...form, telegram: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ደብር</label>
                <input
                  type="text"
                  value={form.parish}
                  onChange={(e) => setForm({ ...form, parish: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ሰፈር / አድራሻ</label>
                <input
                  type="text"
                  value={form.sefer}
                  onChange={(e) => setForm({ ...form, sefer: e.target.value })}
                  placeholder="ምሳሌ፡ ቦሌ / ጃቴ"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setForm({ ...form, status_type: 'student' })}
                className={`py-2 rounded-xl text-xs font-bold border-2 ${
                  form.status_type === 'student'
                    ? 'bg-[#0F2042] text-[#D4AF37] border-[#D4AF37]'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                🎓 ተማሪ
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, status_type: 'worker' })}
                className={`py-2 rounded-xl text-xs font-bold border-2 ${
                  form.status_type === 'worker'
                    ? 'bg-[#0F2042] text-[#D4AF37] border-[#D4AF37]'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                💼 ሠራተኛ
              </button>
            </div>

            {form.status_type === 'student' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ክፍል / የትምህርት ዘርፍ</label>
                <input
                  type="text"
                  value={form.school_level}
                  onChange={(e) => setForm({ ...form, school_level: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">የሥራ / የሙያ ዘርፍ</label>
                <input
                  type="text"
                  value={form.work_field}
                  onChange={(e) => setForm({ ...form, work_field: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ልዩ ተሰጥኦ</label>
                <input
                  type="text"
                  value={form.talent}
                  onChange={(e) => setForm({ ...form, talent: e.target.value })}
                  placeholder="ምሳሌ፡ ዝማሬ፣ ቅኔ፣ ዲዛይን"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">4ቱ የአብነት ቤቶች</label>
                <select
                  value={form.abinet_school}
                  onChange={(e) => setForm({ ...form, abinet_school: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {ABINET_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ዲቁና የተቀበሉበት ዓመት (ዓ.ም.)</label>
                <input
                  type="number"
                  value={form.deacon_year}
                  onChange={(e) => setForm({ ...form, deacon_year: e.target.value })}
                  placeholder="ምሳሌ፡ 2015"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">የአገልግሎት ክፍል</label>
                <input
                  type="text"
                  value={form.service_role}
                  onChange={(e) => setForm({ ...form, service_role: e.target.value })}
                  placeholder="ምሳሌ፡ መዝሙር ክፍል / ትምህርት"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">የንስሐ አባት</label>
                <input
                  type="text"
                  value={form.spiritual_father}
                  onChange={(e) => setForm({ ...form, spiritual_father: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_ordained}
                  onChange={(e) => setForm({ ...form, is_ordained: e.target.checked })}
                  className="accent-[#0F2042]"
                />
                ዲቁና / ክህነት አለኝ
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_sunday_school}
                  onChange={(e) => setForm({ ...form, is_sunday_school: e.target.checked })}
                  className="accent-[#0F2042]"
                />
                የሰንበት ትምህርት ቤት ተማሪ ነኝ
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">አጭር መግለጫ</label>
              <textarea
                rows={2}
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-xl bg-[#0F2042] text-[#D4AF37] font-bold shadow transition disabled:opacity-60"
            >
              {saving ? 'በማስቀመጥ ላይ...' : 'ለውጦችን አስቀምጥ'}
            </button>
          </form>
        )}

        <button
          type="button"
          onClick={handleLogout}
          className="w-full py-2.5 rounded-xl border-2 border-red-200 bg-red-50 text-red-700 font-bold text-sm hover:bg-red-100 transition"
        >
          🚪 ውጣ (Sign Out)
        </button>
      </main>

      <BottomNav isStaff={isStaff} />
    </div>
  );
}
