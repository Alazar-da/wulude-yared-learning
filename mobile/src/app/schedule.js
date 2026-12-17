import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { supabase, isAdminRole } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { loadCache, saveCache } from '../lib/offlineCache';
import {
  ETHIOPIAN_MONTHS,
  ethiopianToGregorian,
  formatEthiopianDate,
  formatEthiopianTime,
  getNextSundayIso,
  toEthiopianDate,
} from '../lib/ethiopianDate';
import { C } from '../lib/theme';
import { Button, Card, Empty, H, Input, Label, Notice, PageHeader, Screen, Select, confirmAsync } from '../components/ui';
import { useNetwork } from '../components/OfflineBanner';

const HOURS = Array.from({ length: 24 }, (_, h) => ({ value: h, label: `${formatEthiopianTime(`${h}:00`)} (${String(h).padStart(2, '0')}:00)` }));
const MINUTES = [0, 15, 30, 45].map((m) => ({ value: m, label: String(m).padStart(2, '0') }));

export default function ScheduleScreen() {
  const { member: me } = useAuth();
  const { online } = useNetwork();
  const [items, setItems] = useState(() => loadCache('schedule_list', []));

  // ቀኑ በኢትዮጵያ አቆጣጠር ይመረጣል (ቀጣዩ እሑድ በነባሪ)
  const nextSun = useMemo(() => toEthiopianDate(getNextSundayIso()), []);
  const [eDay, setEDay] = useState(nextSun.day);
  const [eMonth, setEMonth] = useState(nextSun.month);
  const [eYear, setEYear] = useState(nextSun.year);
  const [hour, setHour] = useState(14);
  const [minute, setMinute] = useState(0);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const isAdmin = isAdminRole(me?.role);
  const greg = ethiopianToGregorian(eYear, eMonth, eDay);
  const startTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  const load = useCallback(async () => {
    if (!online) return;
    const { data, error } = await supabase.from('schedule_changes').select('lesson_date, start_time, note').order('lesson_date', { ascending: true });
    if (error) return setErr(error.message);
    if (data) {
      setItems(data);
      saveCache('schedule_list', data);
    }
  }, [online]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  async function handleSave() {
    setErr('');
    setMsg('');
    if (!greg?.iso) return setErr('እባክዎ ቀን እና ሰዓት ያስገቡ።');
    if (!note.trim()) return setErr('እባክዎ የመርሐ ግብሩን መግለጫ ይጻፉ።');
    setSaving(true);
    const { error } = await supabase
      .from('schedule_changes')
      .upsert({ lesson_date: greg.iso, start_time: `${startTime}:00`, note: note.trim() || null }, { onConflict: 'lesson_date' });
    setSaving(false);
    if (error) return setErr(error.message || 'መርሐ ግብሩን ማስቀመጥ አልተቻለም።');
    setNote('');
    setMsg('መርሐ ግብሩ ተቀምጧል!');
    await load();
  }

  async function handleDelete(dateStr) {
    if (!(await confirmAsync('ይህን መርሐ ግብር ማጥፋት ይፈልጋሉ?', 'አጥፋ'))) return;
    const { error } = await supabase.from('schedule_changes').delete().eq('lesson_date', dateStr);
    if (!error) {
      const next = items.filter((i) => i.lesson_date !== dateStr);
      setItems(next);
      saveCache('schedule_list', next);
    }
  }

  const years = [nextSun.year, nextSun.year + 1];

  return (
    <View style={{ flex: 1 }}>
      <PageHeader title="የማኅበሩ መርሐ ግብር" subtitle="የእሑድ ትምህርት እና መርሐ ግብሮች" />
      <Screen>
        <View style={{ borderRadius: 16, backgroundColor: C.navy, borderWidth: 2, borderColor: C.gold, padding: 16, gap: 8 }}>
          <View style={{ alignSelf: 'flex-start', backgroundColor: C.gold, paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999 }}>
            <Text style={{ color: C.navy, fontSize: 11, fontWeight: '700' }}>⏰ ቋሚ የእሑድ መርሐ ግብር</Text>
          </View>
          <Text style={{ color: C.gold, fontSize: 16, fontWeight: '700' }}>ቀጣይ እሑድ፡ {formatEthiopianDate(getNextSundayIso(), true)}</Text>
          <Text style={{ color: C.slate200, fontSize: 12 }}>• <Text style={{ fontWeight: '700' }}>8:00 ከሰዓት (2:00 PM)</Text> — የማኅበሩ መደበኛ ትምህርት እና የዲያቆናት መርሐ ግብር</Text>
        </View>

        {isAdmin && (
          <Card gold>
            <H>➕ ልዩ መርሐ ግብር / የሰዓት ለውጥ መጨመሪያ</H>
            <Notice msg={msg} err={err} />
            <View>
              <Label>ቀን ({greg?.iso ? formatEthiopianDate(greg.iso, true) : '—'})</Label>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Select style={{ flex: 1 }} value={eDay} onChange={setEDay} options={Array.from({ length: eMonth === 13 ? 6 : 30 }, (_, i) => i + 1)} />
                <Select style={{ flex: 1.4 }} value={eMonth} onChange={setEMonth} options={ETHIOPIAN_MONTHS.map((m, i) => ({ value: i + 1, label: m }))} />
                <Select style={{ flex: 1.2 }} value={eYear} onChange={setEYear} options={years} />
              </View>
            </View>
            <View>
              <Label>ሰዓት ({formatEthiopianTime(startTime)})</Label>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Select style={{ flex: 2 }} value={hour} onChange={setHour} options={HOURS} />
                <Select style={{ flex: 1 }} value={minute} onChange={setMinute} options={MINUTES} />
              </View>
            </View>
            <View>
              <Label>የመርሐ ግብሩ መግለጫ (መምህር፣ ርዕስ፣ አዳራሽ) *</Label>
              <Input multiline value={note} onChangeText={setNote} placeholder="ምሳሌ፡ በካቴድራሉ አዳራሽ የዜማ ትምህርት እና ውይይት ይኖራል" />
            </View>
            <Button title="💾 መርሐ ግብሩን አስቀምጥ" onPress={handleSave} loading={saving} />
          </Card>
        )}

        <H>📅 የተዘጋጁ መርሐ ግብሮች ({items.length})</H>
        {items.length === 0 ? (
          <Empty>ለጊዜው የተለየ የሰዓት ለውጥ የለም — መደበኛው የእሑድ 8:00 ከሰዓት መርሐ ግብር ይቀጥላል።</Empty>
        ) : (
          items.map((it) => (
            <Card key={it.lesson_date} gold style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: C.navy }}>{formatEthiopianDate(it.lesson_date, true)}</Text>
                <View style={{ alignSelf: 'flex-start', backgroundColor: C.navy, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 }}>
                  <Text style={{ color: C.gold, fontSize: 12, fontWeight: '600' }}>🕐 {formatEthiopianTime(it.start_time)}</Text>
                </View>
                {!!it.note && <Text style={{ fontSize: 12, color: C.slate700 }}>{it.note}</Text>}
              </View>
              {isAdmin && (
                <Pressable onPress={() => handleDelete(it.lesson_date)} hitSlop={8}>
                  <Text>🗑️</Text>
                </Pressable>
              )}
            </Card>
          ))
        )}
      </Screen>
    </View>
  );
}
