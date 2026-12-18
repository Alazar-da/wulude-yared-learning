import { useCallback, useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { api } from '../../lib/api';
import { ATTENDANCE, ATTENDANCE_ORDER, rate } from '../../lib/gatherings';
import { C } from '../../lib/theme';
import { Badge, Card, Chip, Empty, Input, Loading, Notice, PageHeader, Screen } from '../../components/ui';
import StaffGuard from '../../components/StaffGuard';
import { displayName } from '../../lib/options';

const RANGES = [
  { key: '30', label: 'ያለፉት 30 ቀናት', days: 30 },
  { key: '90', label: '3 ወር', days: 90 },
  { key: '365', label: '1 ዓመት', days: 365 },
  { key: 'all', label: 'ሁሉም', days: null },
];

function Report() {
  const [range, setRange] = useState('90');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('low');

  const load = useCallback(async () => {
    setLoading(true);
    const days = RANGES.find((r) => r.key === range)?.days;
    const { data, error } = await api.rpc('attendance_report', {
      p_from: days ? new Date(Date.now() - days * 86400000).toISOString() : null,
      p_to: null,
    });
    setErr(error?.message || '');
    setRows(data || []);
    setLoading(false);
  }, [range]);

  useEffect(() => {
    load();
  }, [load]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = rows.filter((r) => !t || (r.full_name || '').toLowerCase().includes(t)).map((r) => ({ ...r, pct: rate(r) ?? 0 }));
    return list.sort((a, b) => (sort === 'low' ? a.pct - b.pct : b.pct - a.pct));
  }, [rows, q, sort]);

  const avg = shown.length ? Math.round(shown.reduce((s, r) => s + r.pct, 0) / shown.length) : 0;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {RANGES.map((r) => (
          <Chip key={r.key} label={r.label} active={range === r.key} onPress={() => setRange(r.key)} />
        ))}
      </View>
      <Notice err={err} />
      <Card gold style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text style={{ fontSize: 30, fontWeight: '900', color: C.navy }}>{avg}%</Text>
        <Text style={{ flex: 1, fontSize: 12, color: C.slate600 }}>የአባላት አማካይ መገኘት ({shown.length} አባላት፣ ቢያንስ አንድ ጊዜ የተመዘገቡ)</Text>
      </Card>
      <Input value={q} onChangeText={setQ} placeholder="🔍 አባል ይፈልጉ..." />
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Chip label="⬇️ ዝቅተኛ መጀመሪያ" active={sort === 'low'} onPress={() => setSort('low')} />
        <Chip label="⬆️ ከፍተኛ መጀመሪያ" active={sort === 'high'} onPress={() => setSort('high')} />
      </View>
      {loading ? (
        <Loading />
      ) : shown.length === 0 ? (
        <Empty>በዚህ ጊዜ ውስጥ የተመዘገበ መገኘት የለም።</Empty>
      ) : (
        shown.map((r) => (
          <Card key={r.member_id} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={{ flex: 1, fontSize: 14, fontWeight: '700', color: C.navy }}>{displayName(r)}</Text>
              <Text style={{ fontSize: 18, fontWeight: '900', color: r.pct >= 75 ? C.green : r.pct >= 50 ? C.amberText : C.red }}>{r.pct}%</Text>
            </View>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: C.slate200 }}>
              <View style={{ width: `${r.pct}%`, height: 6, borderRadius: 3, backgroundColor: r.pct >= 75 ? C.green : r.pct >= 50 ? '#d97706' : C.red }} />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {ATTENDANCE_ORDER.map((k) => (
                <Badge key={k} bg={ATTENDANCE[k].bg} fg={ATTENDANCE[k].fg}>
                  {ATTENDANCE[k].short} {r[k]}
                </Badge>
              ))}
            </View>
          </Card>
        ))
      )}
    </Screen>
  );
}

export default function AttendanceReportScreen() {
  return (
    <View style={{ flex: 1 }}>
      <PageHeader title="የመገኘት ሪፖርት" subtitle="የእያንዳንዱ አባል የመገኘት መጠን" fallbackHref="/manage/gatherings" />
      <StaffGuard>
        <Report />
      </StaffGuard>
    </View>
  );
}
