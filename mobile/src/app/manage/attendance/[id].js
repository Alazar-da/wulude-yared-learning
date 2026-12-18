import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { api } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import { ATTENDANCE, ATTENDANCE_ORDER, kindOf, whenText } from '../../../lib/gatherings';
import { C } from '../../../lib/theme';
import { Badge, Button, Card, Chip, Empty, Input, Loading, Notice, PageHeader, Screen, confirmAsync } from '../../../components/ui';
import StaffGuard from '../../../components/StaffGuard';
import { displayName } from '../../../lib/options';

function AttendanceSheet() {
  const { id } = useLocalSearchParams();
  const gid = Number(id);
  const { member: me } = useAuth();
  const [g, setG] = useState(null);
  const [code, setCode] = useState('');
  const [roster, setRoster] = useState([]);
  const [marks, setMarks] = useState({});
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const [gRes, cRes, mRes, aRes] = await Promise.all([
      api.from('gatherings').select('*').eq('id', gid).maybeSingle(),
      api.from('gathering_codes').select('code').eq('gathering_id', gid).maybeSingle(),
      api.from('members_public').select('id, title, full_name, christian_name, role, is_ordained').order('full_name'),
      api.from('attendance').select('member_id, status, method').eq('gathering_id', gid),
    ]);
    const firstErr = gRes.error || mRes.error || aRes.error;
    if (firstErr) setErr(firstErr.message);
    setG(gRes.data || null);
    setCode(cRes.data?.code || '');
    setRoster(mRes.data || []);
    setMarks(Object.fromEntries((aRes.data || []).map((a) => [a.member_id, a])));
    setLoading(false);
  }, [gid]);

  useEffect(() => {
    load();
  }, [load]);

  // የስብሰባው ተመልካች (audience) ውስጥ ያሉ አባላት ብቻ
  const eligible = useMemo(() => {
    if (!g) return [];
    return roster.filter(
      (m) =>
        g.audience === 'all' ||
        marks[m.id] ||
        (g.audience === 'ordained' && m.is_ordained) ||
        (g.audience === 'not_ordained' && !m.is_ordained)
    );
  }, [roster, g, marks]);

  const counts = useMemo(() => {
    const c = { present: 0, late: 0, excused: 0, absent: 0, none: 0 };
    eligible.forEach((m) => (marks[m.id] ? (c[marks[m.id].status] += 1) : (c.none += 1)));
    return c;
  }, [eligible, marks]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return eligible.filter((m) => {
      const st = marks[m.id]?.status || 'none';
      if (filter !== 'all' && st !== filter) return false;
      return !t || [m.full_name, m.christian_name].some((v) => (v || '').toLowerCase().includes(t));
    });
  }, [eligible, marks, q, filter]);

  async function mark(memberId, status) {
    setErr('');
    setBusy(memberId);
    const current = marks[memberId]?.status;
    if (current === status) {
      const { error } = await api.from('attendance').delete().eq('gathering_id', gid).eq('member_id', memberId);
      if (error) setErr(error.message);
      else
        setMarks((m) => {
          const n = { ...m };
          delete n[memberId];
          return n;
        });
    } else {
      const row = { gathering_id: gid, member_id: memberId, status, method: 'admin', marked_by: me.id, marked_at: new Date().toISOString() };
      const { error } = await api.from('attendance').upsert(row);
      if (error) setErr(error.message);
      else setMarks((m) => ({ ...m, [memberId]: row }));
    }
    setBusy(null);
  }

  async function markRestAbsent() {
    const rest = eligible.filter((m) => !marks[m.id]);
    if (rest.length === 0) return;
    if (!(await confirmAsync(`ያልተመዘገቡ ${rest.length} አባላት "ቀርቷል" ይባሉ?`, 'አዎ'))) return;
    const now = new Date().toISOString();
    const rows = rest.map((m) => ({ gathering_id: gid, member_id: m.id, status: 'absent', method: 'admin', marked_by: me.id, marked_at: now }));
    const { error } = await api.from('attendance').upsert(rows);
    if (error) return setErr(error.message);
    setMarks((m) => ({ ...m, ...Object.fromEntries(rows.map((r) => [r.member_id, r])) }));
    setMsg(`${rows.length} አባላት "ቀርቷል" ተብለዋል።`);
  }

  if (loading) return <Loading />;
  if (!g) return <Empty>ስብሰባው አልተገኘም።</Empty>;

  return (
    <Screen>
      <Card gold style={{ gap: 6 }}>
        <Badge>{kindOf(g.kind).icon} {kindOf(g.kind).label}</Badge>
        <Text style={{ fontSize: 16, fontWeight: '800', color: C.navy }}>{g.title}</Text>
        <Text style={{ fontSize: 12, color: C.slate600 }}>🕒 {whenText(g)}</Text>
        {g.self_checkin && (
          <View style={{ padding: 10, borderRadius: 12, backgroundColor: C.navy, alignItems: 'center', gap: 2 }}>
            <Text style={{ color: C.slate200, fontSize: 11 }}>📲 የራስ-ምዝገባ ኮድ (ለአባላት ያሳዩ)</Text>
            <Text style={{ color: C.gold, fontSize: 28, fontWeight: '900', letterSpacing: 6 }}>{code || 'ኮድ አያስፈልግም'}</Text>
          </View>
        )}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {ATTENDANCE_ORDER.map((k) => (
            <Badge key={k} bg={ATTENDANCE[k].bg} fg={ATTENDANCE[k].fg}>
              {ATTENDANCE[k].short} {ATTENDANCE[k].label} {counts[k]}
            </Badge>
          ))}
          <Badge bg={C.slate100} fg={C.slate600}>⬜ ያልተመዘገበ {counts.none}</Badge>
        </View>
      </Card>

      <Notice msg={msg} err={err} />
      <Input value={q} onChangeText={setQ} placeholder="🔍 አባል ይፈልጉ..." />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <Chip label="ሁሉም" active={filter === 'all'} onPress={() => setFilter('all')} />
        <Chip label="⬜ ያልተመዘገቡ" active={filter === 'none'} onPress={() => setFilter('none')} />
        {ATTENDANCE_ORDER.map((k) => (
          <Chip key={k} label={`${ATTENDANCE[k].short} ${ATTENDANCE[k].label}`} active={filter === k} onPress={() => setFilter(k)} />
        ))}
      </View>
      {counts.none > 0 && <Button small variant="light" title="❌ ያልተመዘገቡትን 'ቀርቷል' አድርግ" onPress={markRestAbsent} />}

      {shown.length === 0 ? (
        <Empty>አባል አልተገኘም።</Empty>
      ) : (
        shown.map((m) => {
          const cur = marks[m.id];
          return (
            <Card key={m.id} style={{ gap: 8, opacity: busy === m.id ? 0.6 : 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: C.navy }}>{displayName(m)}</Text>
                  {!!m.christian_name && <Text style={{ fontSize: 11, color: C.slate500 }}>{m.christian_name}</Text>}
                </View>
                {cur?.method === 'self' && <Badge bg={C.slate100}>📲 ራሱ ተመዝግቧል</Badge>}
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {ATTENDANCE_ORDER.map((k) => {
                  const a = ATTENDANCE[k];
                  const on = cur?.status === k;
                  return (
                    <Pressable
                      key={k}
                      disabled={busy === m.id}
                      onPress={() => mark(m.id, k)}
                      style={{ flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center', borderWidth: 2, borderColor: on ? a.border : C.slate200, backgroundColor: on ? a.bg : C.white }}
                    >
                      <Text style={{ fontSize: 15 }}>{a.short}</Text>
                      <Text style={{ fontSize: 10, fontWeight: '700', color: on ? a.fg : C.slate500 }}>{a.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </Card>
          );
        })
      )}
    </Screen>
  );
}

export default function AttendanceScreen() {
  return (
    <View style={{ flex: 1 }}>
      <PageHeader title="መገኘት መያዣ" subtitle="ለእያንዳንዱ አባል ሁኔታውን ይንኩ" fallbackHref="/manage/gatherings" />
      <StaffGuard>
        <AttendanceSheet />
      </StaffGuard>
    </View>
  );
}
