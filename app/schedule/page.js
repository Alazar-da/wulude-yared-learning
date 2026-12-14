'use client';
import { useEffect, useMemo, useState } from 'react';
import { createClient } from '../../lib/supabase/client';
import { loadCache, saveCache } from '../../lib/offlineCache';
import {
  formatEthiopianDate,
  formatEthiopianTime,
  getNextSundayIso,
} from '../../lib/ethiopianDate';
import PageHeader from '../../components/PageHeader';
import BottomNav from '../../components/BottomNav';

export default function SchedulePage() {
  const supabase = useMemo(() => createClient(), []);

  const [me, setMe] = useState(() => loadCache('home_member', null));
  const [items, setItems] = useState(() => loadCache('schedule_list', []));
  const [lessonDate, setLessonDate] = useState(() => getNextSundayIso());
  const [startTime, setStartTime] = useState('07:30');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function loadSchedules() {
    if (typeof window !== 'undefined' && !window.navigator.onLine) return;
    const { data, error } = await supabase
      .from('schedule_changes')
      .select('lesson_date, start_time, note')
      .order('lesson_date', { ascending: true });
    if (error) {
      setErr(error.message);
      return;
    }
    if (data) {
      setItems(data);
      saveCache('schedule_list', data);
    }
  }

  useEffect(() => {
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
      await loadSchedules();
    })();
  }, [supabase]);

  async function handleSave(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!lessonDate || !startTime) {
      setErr('እባክዎ ቀን እና ሰዓት ያስገቡ።');
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from('schedule_changes')
      .upsert(
        {
          lesson_date: lessonDate,
          start_time: startTime.length === 5 ? `${startTime}:00` : startTime,
          note: note.trim() || null,
        },
        { onConflict: 'lesson_date' }
      );
    if (error) {
      setErr(error.message || 'መርሐ ግብሩን ማስቀመጥ አልተቻለም።');
      setSaving(false);
      return;
    }
    setNote('');
    setMsg('መርሐ ግብሩ ተቀምጧል!');
    setSaving(false);
    await loadSchedules();
  }

  async function handleDelete(dateStr) {
    const { error } = await supabase
      .from('schedule_changes')
      .delete()
      .eq('lesson_date', dateStr);
    if (!error) {
      const next = items.filter((i) => i.lesson_date !== dateStr);
      setItems(next);
      saveCache('schedule_list', next);
    }
  }

  const isStaff = ['admin', 'main_admin', 'staff', 'teacher'].includes(me?.role);
  const isAdmin = ['admin', 'main_admin'].includes(me?.role);

  return (
    <div className="min-h-screen bg-[#f6f4ee] pb-24">
      <PageHeader
        title="የማኅበሩ መርሐ ግብር"
        subtitle="የእሑድ ቅዳሴ እና ትምህርት ሰዓታት"
      />

      <main className="max-w-3xl mx-auto p-4 space-y-4">
        {/* መደበኛ የሳምንቱ መርሐ ግብር */}
        <div className="rounded-2xl bg-[#0F2042] text-white border-2 border-[#D4AF37] p-4 shadow space-y-2">
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#D4AF37] text-[#0F2042] text-[11px] font-bold">
            ⏰ ቋሚ የእሑድ መርሐ ግብር
          </span>
          <h2 className="text-base font-bold text-[#D4AF37]">
            ቀጣይ እሑድ፡ {formatEthiopianDate(getNextSundayIso(), true)}
          </h2>
          <p className="text-xs text-slate-200 leading-relaxed">
            • <b>1:30 ከጠዋቱ (7:30 AM)</b> — የቅዳሴ አገልግሎት ዝግጅት<br />
            • <b>2:00 ከጠዋቱ (8:00 AM)</b> — የዲያቆናት ትምህርት እና መዝሙር መርሐ ግብር
          </p>
        </div>

        {isAdmin && (
          <form
            onSubmit={handleSave}
            className="bg-white rounded-2xl border border-[#D4AF37]/60 p-4 shadow-sm space-y-3"
          >
            <h3 className="text-sm font-bold text-[#0F2042]">
              ➕ ልዩ መርሐ ግብር / የሰዓት ለውጥ መጨመሪያ
            </h3>
            {msg && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                ✅ {msg}
              </div>
            )}
            {err && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                ⚠️ {err}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ቀን ({formatEthiopianDate(lessonDate, true)})
                </label>
                <input
                  type="date"
                  required
                  value={lessonDate}
                  onChange={(e) => setLessonDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ሰዓት ({formatEthiopianTime(startTime)})
                </label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                የመርሐ ግብሩ መግለጫ (ርዕስ፣ አዳራሽ፣ ማሳሰቢያ) *
              </label>
              <textarea
                rows={2}
                required
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="ምሳሌ፡ በካቴድራሉ አዳራሽ የዜማ ትምህርት እና የአባላት ውይይት ይኖራል"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-xl bg-[#0F2042] text-[#D4AF37] text-sm font-bold shadow disabled:opacity-60"
            >
              {saving ? 'በማስቀመጥ ላይ...' : '💾 መርሐ ግብሩን አስቀምጥ'}
            </button>
          </form>
        )}

        {/* የተመዘገቡ መርሐ ግብሮች */}
        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-[#0F2042]">
            📅 የተዘጋጁ መርሐ ግብሮች ({items.length})
          </h3>
          {items.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 text-center text-xs text-slate-500">
              ለጊዜው የተለየ የሰዓት ለውጥ የለም — መደበኛው የእሑድ መርሐ ግብር ይቀጥላል።
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.lesson_date}
                className="bg-white rounded-2xl border border-[#D4AF37]/40 p-4 shadow-sm flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#0F2042]">
                    {formatEthiopianDate(item.lesson_date, true)}
                  </p>
                  <p className="text-xs font-semibold text-[#D4AF37] bg-[#0F2042] inline-block px-2 py-0.5 rounded-md">
                    🕐 {formatEthiopianTime(item.start_time)}
                  </p>
                  {item.note && (
                    <p className="text-xs text-slate-700 leading-relaxed pt-1">
                      {item.note}
                    </p>
                  )}
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleDelete(item.lesson_date)}
                    className="text-xs text-red-600 font-bold shrink-0"
                  >
                    🗑️
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </main>

      <BottomNav isStaff={isStaff} />
    </div>
  );
}'use client';
import { useEffect, useMemo, useState } from 'react';
import { createClient } from '../../lib/supabase/client';
import { loadCache, saveCache } from '../../lib/offlineCache';
import {
  formatEthiopianDate,
  formatEthiopianTime,
  getNextSundayIso,
} from '../../lib/ethiopianDate';
import PageHeader from '../../components/PageHeader';
import BottomNav from '../../components/BottomNav';

export default function SchedulePage() {
  const supabase = useMemo(() => createClient(), []);

  const [me, setMe] = useState(() => loadCache('home_member', null));
  const [items, setItems] = useState(() => loadCache('schedule_list', []));
  const [lessonDate, setLessonDate] = useState(() => getNextSundayIso());
  const [startTime, setStartTime] = useState('07:30');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function loadSchedules() {
    if (typeof window !== 'undefined' && !window.navigator.onLine) return;
    const { data, error } = await supabase
      .from('schedule_changes')
      .select('lesson_date, start_time, note')
      .order('lesson_date', { ascending: true });
    if (error) {
      setErr(error.message);
      return;
    }
    if (data) {
      setItems(data);
      saveCache('schedule_list', data);
    }
  }

  useEffect(() => {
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
      await loadSchedules();
    })();
  }, [supabase]);

  async function handleSave(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!lessonDate || !startTime) {
      setErr('እባክዎ ቀን እና ሰዓት ያስገቡ።');
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from('schedule_changes')
      .upsert(
        {
          lesson_date: lessonDate,
          start_time: startTime.length === 5 ? `${startTime}:00` : startTime,
          note: note.trim() || null,
        },
        { onConflict: 'lesson_date' }
      );
    if (error) {
      setErr(error.message || 'መርሐ ግብሩን ማስቀመጥ አልተቻለም።');
      setSaving(false);
      return;
    }
    setNote('');
    setMsg('መርሐ ግብሩ ተቀምጧል!');
    setSaving(false);
    await loadSchedules();
  }

  async function handleDelete(dateStr) {
    const { error } = await supabase
      .from('schedule_changes')
      .delete()
      .eq('lesson_date', dateStr);
    if (!error) {
      const next = items.filter((i) => i.lesson_date !== dateStr);
      setItems(next);
      saveCache('schedule_list', next);
    }
  }

  const isStaff = ['admin', 'main_admin', 'staff', 'teacher'].includes(me?.role);
  const isAdmin = ['admin', 'main_admin'].includes(me?.role);

  return (
    <div className="min-h-screen bg-[#f6f4ee] pb-24">
      <PageHeader
        title="የማኅበሩ መርሐ ግብር"
        subtitle="የእሑድ ቅዳሴ እና ትምህርት ሰዓታት"
      />

      <main className="max-w-3xl mx-auto p-4 space-y-4">
        {/* መደበኛ የሳምንቱ መርሐ ግብር */}
        <div className="rounded-2xl bg-[#0F2042] text-white border-2 border-[#D4AF37] p-4 shadow space-y-2">
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#D4AF37] text-[#0F2042] text-[11px] font-bold">
            ⏰ ቋሚ የእሑድ መርሐ ግብር
          </span>
          <h2 className="text-base font-bold text-[#D4AF37]">
            ቀጣይ እሑድ፡ {formatEthiopianDate(getNextSundayIso(), true)}
          </h2>
          <p className="text-xs text-slate-200 leading-relaxed">
            • <b>1:30 ከጠዋቱ (7:30 AM)</b> — የቅዳሴ አገልግሎት ዝግጅት<br />
            • <b>2:00 ከጠዋቱ (8:00 AM)</b> — የዲያቆናት ትምህርት እና መዝሙር መርሐ ግብር
          </p>
        </div>

        {isAdmin && (
          <form
            onSubmit={handleSave}
            className="bg-white rounded-2xl border border-[#D4AF37]/60 p-4 shadow-sm space-y-3"
          >
            <h3 className="text-sm font-bold text-[#0F2042]">
              ➕ ልዩ መርሐ ግብር / የሰዓት ለውጥ መጨመሪያ
            </h3>
            {msg && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                ✅ {msg}
              </div>
            )}
            {err && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                ⚠️ {err}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ቀን ({formatEthiopianDate(lessonDate, true)})
                </label>
                <input
                  type="date"
                  required
                  value={lessonDate}
                  onChange={(e) => setLessonDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ሰዓት ({formatEthiopianTime(startTime)})
                </label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                የመርሐ ግብሩ መግለጫ (ርዕስ፣ አዳራሽ፣ ማሳሰቢያ) *
              </label>
              <textarea
                rows={2}
                required
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="ምሳሌ፡ በካቴድራሉ አዳራሽ የዜማ ትምህርት እና የአባላት ውይይት ይኖራል"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-xl bg-[#0F2042] text-[#D4AF37] text-sm font-bold shadow disabled:opacity-60"
            >
              {saving ? 'በማስቀመጥ ላይ...' : '💾 መርሐ ግብሩን አስቀምጥ'}
            </button>
          </form>
        )}

        {/* የተመዘገቡ መርሐ ግብሮች */}
        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-[#0F2042]">
            📅 የተዘጋጁ መርሐ ግብሮች ({items.length})
          </h3>
          {items.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 text-center text-xs text-slate-500">
              ለጊዜው የተለየ የሰዓት ለውጥ የለም — መደበኛው የእሑድ መርሐ ግብር ይቀጥላል።
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.lesson_date}
                className="bg-white rounded-2xl border border-[#D4AF37]/40 p-4 shadow-sm flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#0F2042]">
                    {formatEthiopianDate(item.lesson_date, true)}
                  </p>
                  <p className="text-xs font-semibold text-[#D4AF37] bg-[#0F2042] inline-block px-2 py-0.5 rounded-md">
                    🕐 {formatEthiopianTime(item.start_time)}
                  </p>
                  {item.note && (
                    <p className="text-xs text-slate-700 leading-relaxed pt-1">
                      {item.note}
                    </p>
                  )}
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleDelete(item.lesson_date)}
                    className="text-xs text-red-600 font-bold shrink-0"
                  >
                    🗑️
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </main>

      <BottomNav isStaff={isStaff} />
    </div>
  );
}'use client';
import { useEffect, useMemo, useState } from 'react';
import { createClient } from '../../lib/supabase/client';
import { loadCache, saveCache } from '../../lib/offlineCache';
import {
  formatEthiopianDate,
  formatEthiopianTime,
  getNextSundayIso,
} from '../../lib/ethiopianDate';
import PageHeader from '../../components/PageHeader';
import BottomNav from '../../components/BottomNav';

export default function SchedulePage() {
  const supabase = useMemo(() => createClient(), []);

  const [me, setMe] = useState(() => loadCache('home_member', null));
  const [items, setItems] = useState(() => loadCache('schedule_list', []));
  const [lessonDate, setLessonDate] = useState(() => getNextSundayIso());
  const [startTime, setStartTime] = useState('07:30');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function loadSchedules() {
    if (typeof window !== 'undefined' && !window.navigator.onLine) return;
    const { data, error } = await supabase
      .from('schedule_changes')
      .select('lesson_date, start_time, note')
      .order('lesson_date', { ascending: true });
    if (error) {
      setErr(error.message);
      return;
    }
    if (data) {
      setItems(data);
      saveCache('schedule_list', data);
    }
  }

  useEffect(() => {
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
      await loadSchedules();
    })();
  }, [supabase]);

  async function handleSave(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!lessonDate || !startTime) {
      setErr('እባክዎ ቀን እና ሰዓት ያስገቡ።');
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from('schedule_changes')
      .upsert(
        {
          lesson_date: lessonDate,
          start_time: startTime.length === 5 ? `${startTime}:00` : startTime,
          note: note.trim() || null,
        },
        { onConflict: 'lesson_date' }
      );
    if (error) {
      setErr(error.message || 'መርሐ ግብሩን ማስቀመጥ አልተቻለም።');
      setSaving(false);
      return;
    }
    setNote('');
    setMsg('መርሐ ግብሩ ተቀምጧል!');
    setSaving(false);
    await loadSchedules();
  }

  async function handleDelete(dateStr) {
    const { error } = await supabase
      .from('schedule_changes')
      .delete()
      .eq('lesson_date', dateStr);
    if (!error) {
      const next = items.filter((i) => i.lesson_date !== dateStr);
      setItems(next);
      saveCache('schedule_list', next);
    }
  }

  const isStaff = ['admin', 'main_admin', 'staff', 'teacher'].includes(me?.role);
  const isAdmin = ['admin', 'main_admin'].includes(me?.role);

  return (
    <div className="min-h-screen bg-[#f6f4ee] pb-24">
      <PageHeader
        title="የማኅበሩ መርሐ ግብር"
        subtitle="የእሑድ ቅዳሴ እና ትምህርት ሰዓታት"
      />

      <main className="max-w-3xl mx-auto p-4 space-y-4">
        {/* መደበኛ የሳምንቱ መርሐ ግብር */}
        <div className="rounded-2xl bg-[#0F2042] text-white border-2 border-[#D4AF37] p-4 shadow space-y-2">
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#D4AF37] text-[#0F2042] text-[11px] font-bold">
            ⏰ ቋሚ የእሑድ መርሐ ግብር
          </span>
          <h2 className="text-base font-bold text-[#D4AF37]">
            ቀጣይ እሑድ፡ {formatEthiopianDate(getNextSundayIso(), true)}
          </h2>
          <p className="text-xs text-slate-200 leading-relaxed">
            • <b>1:30 ከጠዋቱ (7:30 AM)</b> — የቅዳሴ አገልግሎት ዝግጅት<br />
            • <b>2:00 ከጠዋቱ (8:00 AM)</b> — የዲያቆናት ትምህርት እና መዝሙር መርሐ ግብር
          </p>
        </div>

        {isAdmin && (
          <form
            onSubmit={handleSave}
            className="bg-white rounded-2xl border border-[#D4AF37]/60 p-4 shadow-sm space-y-3"
          >
            <h3 className="text-sm font-bold text-[#0F2042]">
              ➕ ልዩ መርሐ ግብር / የሰዓት ለውጥ መጨመሪያ
            </h3>
            {msg && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                ✅ {msg}
              </div>
            )}
            {err && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                ⚠️ {err}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ቀን ({formatEthiopianDate(lessonDate, true)})
                </label>
                <input
                  type="date"
                  required
                  value={lessonDate}
                  onChange={(e) => setLessonDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ሰዓት ({formatEthiopianTime(startTime)})
                </label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                የመርሐ ግብሩ መግለጫ (ርዕስ፣ አዳራሽ፣ ማሳሰቢያ) *
              </label>
              <textarea
                rows={2}
                required
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="ምሳሌ፡ በካቴድራሉ አዳራሽ የዜማ ትምህርት እና የአባላት ውይይት ይኖራል"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-xl bg-[#0F2042] text-[#D4AF37] text-sm font-bold shadow disabled:opacity-60"
            >
              {saving ? 'በማስቀመጥ ላይ...' : '💾 መርሐ ግብሩን አስቀምጥ'}
            </button>
          </form>
        )}

        {/* የተመዘገቡ መርሐ ግብሮች */}
        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-[#0F2042]">
            📅 የተዘጋጁ መርሐ ግብሮች ({items.length})
          </h3>
          {items.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 text-center text-xs text-slate-500">
              ለጊዜው የተለየ የሰዓት ለውጥ የለም — መደበኛው የእሑድ መርሐ ግብር ይቀጥላል።
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.lesson_date}
                className="bg-white rounded-2xl border border-[#D4AF37]/40 p-4 shadow-sm flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#0F2042]">
                    {formatEthiopianDate(item.lesson_date, true)}
                  </p>
                  <p className="text-xs font-semibold text-[#D4AF37] bg-[#0F2042] inline-block px-2 py-0.5 rounded-md">
                    🕐 {formatEthiopianTime(item.start_time)}
                  </p>
                  {item.note && (
                    <p className="text-xs text-slate-700 leading-relaxed pt-1">
                      {item.note}
                    </p>
                  )}
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleDelete(item.lesson_date)}
                    className="text-xs text-red-600 font-bold shrink-0"
                  >
                    🗑️
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </main>

      <BottomNav isStaff={isStaff} />
    </div>
  );
}'use client';
import { useEffect, useMemo, useState } from 'react';
import { createClient } from '../../lib/supabase/client';
import { loadCache, saveCache } from '../../lib/offlineCache';
import {
  formatEthiopianDate,
  formatEthiopianTime,
  getNextSundayIso,
} from '../../lib/ethiopianDate';
import PageHeader from '../../components/PageHeader';
import BottomNav from '../../components/BottomNav';

export default function SchedulePage() {
  const supabase = useMemo(() => createClient(), []);

  const [me, setMe] = useState(() => loadCache('home_member', null));
  const [items, setItems] = useState(() => loadCache('schedule_list', []));
  const [lessonDate, setLessonDate] = useState(() => getNextSundayIso());
  const [startTime, setStartTime] = useState('07:30');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function loadSchedules() {
    if (typeof window !== 'undefined' && !window.navigator.onLine) return;
    const { data, error } = await supabase
      .from('schedule_changes')
      .select('lesson_date, start_time, note')
      .order('lesson_date', { ascending: true });
    if (error) {
      setErr(error.message);
      return;
    }
    if (data) {
      setItems(data);
      saveCache('schedule_list', data);
    }
  }

  useEffect(() => {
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
      await loadSchedules();
    })();
  }, [supabase]);

  async function handleSave(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!lessonDate || !startTime) {
      setErr('እባክዎ ቀን እና ሰዓት ያስገቡ።');
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from('schedule_changes')
      .upsert(
        {
          lesson_date: lessonDate,
          start_time: startTime.length === 5 ? `${startTime}:00` : startTime,
          note: note.trim() || null,
        },
        { onConflict: 'lesson_date' }
      );
    if (error) {
      setErr(error.message || 'መርሐ ግብሩን ማስቀመጥ አልተቻለም።');
      setSaving(false);
      return;
    }
    setNote('');
    setMsg('መርሐ ግብሩ ተቀምጧል!');
    setSaving(false);
    await loadSchedules();
  }

  async function handleDelete(dateStr) {
    const { error } = await supabase
      .from('schedule_changes')
      .delete()
      .eq('lesson_date', dateStr);
    if (!error) {
      const next = items.filter((i) => i.lesson_date !== dateStr);
      setItems(next);
      saveCache('schedule_list', next);
    }
  }

  const isStaff = ['admin', 'main_admin', 'staff', 'teacher'].includes(me?.role);
  const isAdmin = ['admin', 'main_admin'].includes(me?.role);

  return (
    <div className="min-h-screen bg-[#f6f4ee] pb-24">
      <PageHeader
        title="የማኅበሩ መርሐ ግብር"
        subtitle="የእሑድ ቅዳሴ እና ትምህርት ሰዓታት"
      />

      <main className="max-w-3xl mx-auto p-4 space-y-4">
        {/* መደበኛ የሳምንቱ መርሐ ግብር */}
        <div className="rounded-2xl bg-[#0F2042] text-white border-2 border-[#D4AF37] p-4 shadow space-y-2">
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#D4AF37] text-[#0F2042] text-[11px] font-bold">
            ⏰ ቋሚ የእሑድ መርሐ ግብር
          </span>
          <h2 className="text-base font-bold text-[#D4AF37]">
            ቀጣይ እሑድ፡ {formatEthiopianDate(getNextSundayIso(), true)}
          </h2>
          <p className="text-xs text-slate-200 leading-relaxed">
            • <b>1:30 ከጠዋቱ (7:30 AM)</b> — የቅዳሴ አገልግሎት ዝግጅት<br />
            • <b>2:00 ከጠዋቱ (8:00 AM)</b> — የዲያቆናት ትምህርት እና መዝሙር መርሐ ግብር
          </p>
        </div>

        {isAdmin && (
          <form
            onSubmit={handleSave}
            className="bg-white rounded-2xl border border-[#D4AF37]/60 p-4 shadow-sm space-y-3"
          >
            <h3 className="text-sm font-bold text-[#0F2042]">
              ➕ ልዩ መርሐ ግብር / የሰዓት ለውጥ መጨመሪያ
            </h3>
            {msg && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                ✅ {msg}
              </div>
            )}
            {err && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                ⚠️ {err}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ቀን ({formatEthiopianDate(lessonDate, true)})
                </label>
                <input
                  type="date"
                  required
                  value={lessonDate}
                  onChange={(e) => setLessonDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ሰዓት ({formatEthiopianTime(startTime)})
                </label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                የመርሐ ግብሩ መግለጫ (ርዕስ፣ አዳራሽ፣ ማሳሰቢያ) *
              </label>
              <textarea
                rows={2}
                required
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="ምሳሌ፡ በካቴድራሉ አዳራሽ የዜማ ትምህርት እና የአባላት ውይይት ይኖራል"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-xl bg-[#0F2042] text-[#D4AF37] text-sm font-bold shadow disabled:opacity-60"
            >
              {saving ? 'በማስቀመጥ ላይ...' : '💾 መርሐ ግብሩን አስቀምጥ'}
            </button>
          </form>
        )}

        {/* የተመዘገቡ መርሐ ግብሮች */}
        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-[#0F2042]">
            📅 የተዘጋጁ መርሐ ግብሮች ({items.length})
          </h3>
          {items.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 text-center text-xs text-slate-500">
              ለጊዜው የተለየ የሰዓት ለውጥ የለም — መደበኛው የእሑድ መርሐ ግብር ይቀጥላል።
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.lesson_date}
                className="bg-white rounded-2xl border border-[#D4AF37]/40 p-4 shadow-sm flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#0F2042]">
                    {formatEthiopianDate(item.lesson_date, true)}
                  </p>
                  <p className="text-xs font-semibold text-[#D4AF37] bg-[#0F2042] inline-block px-2 py-0.5 rounded-md">
                    🕐 {formatEthiopianTime(item.start_time)}
                  </p>
                  {item.note && (
                    <p className="text-xs text-slate-700 leading-relaxed pt-1">
                      {item.note}
                    </p>
                  )}
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleDelete(item.lesson_date)}
                    className="text-xs text-red-600 font-bold shrink-0"
                  >
                    🗑️
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </main>

      <BottomNav isStaff={isStaff} />
    </div>
  );
}'use client';
import { useEffect, useMemo, useState } from 'react';
import { createClient } from '../../lib/supabase/client';
import { loadCache, saveCache } from '../../lib/offlineCache';
import {
  formatEthiopianDate,
  formatEthiopianTime,
  getNextSundayIso,
} from '../../lib/ethiopianDate';
import PageHeader from '../../components/PageHeader';
import BottomNav from '../../components/BottomNav';

export default function SchedulePage() {
  const supabase = useMemo(() => createClient(), []);

  const [me, setMe] = useState(() => loadCache('home_member', null));
  const [items, setItems] = useState(() => loadCache('schedule_list', []));
  const [lessonDate, setLessonDate] = useState(() => getNextSundayIso());
  const [startTime, setStartTime] = useState('07:30');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function loadSchedules() {
    if (typeof window !== 'undefined' && !window.navigator.onLine) return;
    const { data, error } = await supabase
      .from('schedule_changes')
      .select('lesson_date, start_time, note')
      .order('lesson_date', { ascending: true });
    if (error) {
      setErr(error.message);
      return;
    }
    if (data) {
      setItems(data);
      saveCache('schedule_list', data);
    }
  }

  useEffect(() => {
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
      await loadSchedules();
    })();
  }, [supabase]);

  async function handleSave(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!lessonDate || !startTime) {
      setErr('እባክዎ ቀን እና ሰዓት ያስገቡ።');
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from('schedule_changes')
      .upsert(
        {
          lesson_date: lessonDate,
          start_time: startTime.length === 5 ? `${startTime}:00` : startTime,
          note: note.trim() || null,
        },
        { onConflict: 'lesson_date' }
      );
    if (error) {
      setErr(error.message || 'መርሐ ግብሩን ማስቀመጥ አልተቻለም።');
      setSaving(false);
      return;
    }
    setNote('');
    setMsg('መርሐ ግብሩ ተቀምጧል!');
    setSaving(false);
    await loadSchedules();
  }

  async function handleDelete(dateStr) {
    const { error } = await supabase
      .from('schedule_changes')
      .delete()
      .eq('lesson_date', dateStr);
    if (!error) {
      const next = items.filter((i) => i.lesson_date !== dateStr);
      setItems(next);
      saveCache('schedule_list', next);
    }
  }

  const isStaff = ['admin', 'main_admin', 'staff', 'teacher'].includes(me?.role);
  const isAdmin = ['admin', 'main_admin'].includes(me?.role);

  return (
    <div className="min-h-screen bg-[#f6f4ee] pb-24">
      <PageHeader
        title="የማኅበሩ መርሐ ግብር"
        subtitle="የእሑድ ቅዳሴ እና ትምህርት ሰዓታት"
      />

      <main className="max-w-3xl mx-auto p-4 space-y-4">
        {/* መደበኛ የሳምንቱ መርሐ ግብር */}
        <div className="rounded-2xl bg-[#0F2042] text-white border-2 border-[#D4AF37] p-4 shadow space-y-2">
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#D4AF37] text-[#0F2042] text-[11px] font-bold">
            ⏰ ቋሚ የእሑድ መርሐ ግብር
          </span>
          <h2 className="text-base font-bold text-[#D4AF37]">
            ቀጣይ እሑድ፡ {formatEthiopianDate(getNextSundayIso(), true)}
          </h2>
          <p className="text-xs text-slate-200 leading-relaxed">
            • <b>1:30 ከጠዋቱ (7:30 AM)</b> — የቅዳሴ አገልግሎት ዝግጅት<br />
            • <b>2:00 ከጠዋቱ (8:00 AM)</b> — የዲያቆናት ትምህርት እና መዝሙር መርሐ ግብር
          </p>
        </div>

        {isAdmin && (
          <form
            onSubmit={handleSave}
            className="bg-white rounded-2xl border border-[#D4AF37]/60 p-4 shadow-sm space-y-3"
          >
            <h3 className="text-sm font-bold text-[#0F2042]">
              ➕ ልዩ መርሐ ግብር / የሰዓት ለውጥ መጨመሪያ
            </h3>
            {msg && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                ✅ {msg}
              </div>
            )}
            {err && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                ⚠️ {err}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ቀን ({formatEthiopianDate(lessonDate, true)})
                </label>
                <input
                  type="date"
                  required
                  value={lessonDate}
                  onChange={(e) => setLessonDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ሰዓት ({formatEthiopianTime(startTime)})
                </label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                የመርሐ ግብሩ መግለጫ (ርዕስ፣ አዳራሽ፣ ማሳሰቢያ) *
              </label>
              <textarea
                rows={2}
                required
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="ምሳሌ፡ በካቴድራሉ አዳራሽ የዜማ ትምህርት እና የአባላት ውይይት ይኖራል"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-xl bg-[#0F2042] text-[#D4AF37] text-sm font-bold shadow disabled:opacity-60"
            >
              {saving ? 'በማስቀመጥ ላይ...' : '💾 መርሐ ግብሩን አስቀምጥ'}
            </button>
          </form>
        )}

        {/* የተመዘገቡ መርሐ ግብሮች */}
        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-[#0F2042]">
            📅 የተዘጋጁ መርሐ ግብሮች ({items.length})
          </h3>
          {items.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 text-center text-xs text-slate-500">
              ለጊዜው የተለየ የሰዓት ለውጥ የለም — መደበኛው የእሑድ መርሐ ግብር ይቀጥላል።
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.lesson_date}
                className="bg-white rounded-2xl border border-[#D4AF37]/40 p-4 shadow-sm flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#0F2042]">
                    {formatEthiopianDate(item.lesson_date, true)}
                  </p>
                  <p className="text-xs font-semibold text-[#D4AF37] bg-[#0F2042] inline-block px-2 py-0.5 rounded-md">
                    🕐 {formatEthiopianTime(item.start_time)}
                  </p>
                  {item.note && (
                    <p className="text-xs text-slate-700 leading-relaxed pt-1">
                      {item.note}
                    </p>
                  )}
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleDelete(item.lesson_date)}
                    className="text-xs text-red-600 font-bold shrink-0"
                  >
                    🗑️
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </main>

      <BottomNav isStaff={isStaff} />
    </div>
  );
}v
