import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, Text, View } from 'react-native';
import { useRouter, useSegments } from 'expo-router';
import { api, isStaffRole } from '../lib/api';
import { useAuth } from '../lib/auth';
import { loadCache, saveCache } from '../lib/offlineCache';
import { ATTENDANCE, kindOf, whenText, isUpcoming, checkinOpen, rate, checkinError } from '../lib/gatherings';
import { C } from '../lib/theme';
import { Badge, Button, Card, Chip, Empty, Input, Notice, PageHeader, Screen } from '../components/ui';
import { useNetwork } from '../components/OfflineBanner';
import StorageImage from '../components/StorageImage';

function GatheringCard({ g, myStatus, onCheckedIn, canCheckIn }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const k = kindOf(g.kind);
  const a = myStatus ? ATTENDANCE[myStatus] : null;
  const open = canCheckIn && checkinOpen(g) && !myStatus;

  async function checkIn() {
    setErr('');
    setBusy(true);
    const { data, error } = await api.rpc('check_in', { p_gathering_id: g.id, p_code: code.trim() || null });
    setBusy(false);
    if (error) return setErr(checkinError(error));
    onCheckedIn(g.id, data);
  }

  return (
    <Card style={{ gap: 8, borderWidth: open ? 2 : 0, borderColor: C.gold }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <Badge>{k.icon} {k.label}</Badge>
        {a && <Badge bg={a.bg} fg={a.fg}>{a.short} {a.label}</Badge>}
      </View>
      {!!g.image_path && <StorageImage path={g.image_path} />}
      <Text style={{ fontSize: 15, fontWeight: '800', color: C.navy }}>{g.title}</Text>
      <Text style={{ fontSize: 12, color: C.slate600 }}>🕒 {whenText(g)}</Text>
      {!!g.location && <Text style={{ fontSize: 12, color: C.slate600 }}>📍 {g.location}</Text>}
      {!!g.description && <Text style={{ fontSize: 13, color: C.text }}>{g.description}</Text>}
      {open && (
        <View style={{ gap: 6, padding: 10, borderRadius: 12, backgroundColor: C.goldSoft }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: C.navy }}>📲 በቦታው ከሆኑ "ተገኝቻለሁ" ይበሉ</Text>
          <Input value={code} onChangeText={setCode} placeholder="የመገኘት ኮድ (ከተሰጠ)" autoCapitalize="characters" />
          <Notice err={err} />
          <Button title="✋ ተገኝቻለሁ" onPress={checkIn} loading={busy} />
        </View>
      )}
    </Card>
  );
}

export default function GatheringsScreen() {
  const router = useRouter();
  const { member } = useAuth();
  const { online } = useNetwork();
  const [list, setList] = useState(() => loadCache('gatherings', []));
  const [mine, setMine] = useState(() => loadCache('my_attendance', []));
  const [tab, setTab] = useState('upcoming');
  const [refreshing, setRefreshing] = useState(false);

  const isStaff = isStaffRole(member?.role);
  const approved = member?.status === 'approved';

  const inTab = useSegments()[0] === '(tabs)';

  const load = useCallback(async () => {
    if (!online) return;
    try {
      const [g, a] = await Promise.all([
        api.from('gatherings').select('*').order('starts_at', { ascending: false }).limit(200),
        // the member app has no account, so no personal attendance history
        member?.id ? api.from('attendance').select('gathering_id, status').eq('member_id', member.id) : { data: null },
      ]);
      if (g.data) {
        setList(g.data);
        saveCache('gatherings', g.data);
      }
      if (a.data) {
        setMine(a.data);
        saveCache('my_attendance', a.data);
      }
    } catch {
      // offline
    }
  }, [online, member?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const statusById = useMemo(() => Object.fromEntries(mine.map((a) => [a.gathering_id, a.status])), [mine]);
  const summary = useMemo(() => {
    const s = { present: 0, late: 0, absent: 0, excused: 0 };
    mine.forEach((a) => (s[a.status] = (s[a.status] || 0) + 1));
    return s;
  }, [mine]);
  const pct = rate(summary);

  const shown = useMemo(() => {
    const up = list.filter(isUpcoming).sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
    const past = list.filter((g) => !isUpcoming(g));
    return tab === 'upcoming' ? up : past;
  }, [list, tab]);

  return (
    <View style={{ flex: 1 }}>
      <PageHeader
        title={member?.id ? 'ስብሰባዎች እና መገኘት' : 'ስብሰባዎች'}
        subtitle={member?.id ? 'መርሐ ግብሮች፣ ራስ-ምዝገባ እና የመገኘት ታሪክዎ' : 'የሚመጡ እና ያለፉ ስብሰባዎች፣ መርሐ ግብሮች'}
        back={!inTab}
        right={
          isStaff ? (
            <Button small variant="gold" title="⚙️ አስተዳድር" onPress={() => router.push('/manage/gatherings')} />
          ) : null
        }
      />
      <Screen
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
            tintColor={C.navy}
          />
        }
      >
        {mine.length > 0 && (
          <Card gold style={{ gap: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: C.navy }}>📊 የእርስዎ መገኘት</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Text style={{ fontSize: 30, fontWeight: '900', color: pct >= 75 ? C.green : pct >= 50 ? C.amberText : C.red }}>{pct}%</Text>
              <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {Object.entries(ATTENDANCE).map(([k, a]) => (
                  <Badge key={k} bg={a.bg} fg={a.fg}>
                    {a.short} {a.label} {summary[k] || 0}
                  </Badge>
                ))}
              </View>
            </View>
          </Card>
        )}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="🔜 የሚመጡ" active={tab === 'upcoming'} onPress={() => setTab('upcoming')} />
          <Chip label="🕘 ያለፉ" active={tab === 'past'} onPress={() => setTab('past')} />
        </View>
        {shown.length === 0 ? (
          <Empty>{tab === 'upcoming' ? 'የሚመጣ ስብሰባ የለም።' : 'ያለፈ ስብሰባ የለም።'}</Empty>
        ) : (
          shown.map((g) => (
            <GatheringCard
              key={g.id}
              g={g}
              myStatus={statusById[g.id]}
              canCheckIn={approved}
              onCheckedIn={(id, status) => {
                const next = [...mine.filter((a) => a.gathering_id !== id), { gathering_id: id, status }];
                setMine(next);
                saveCache('my_attendance', next);
              }}
            />
          ))
        )}
      </Screen>
    </View>
  );
}
