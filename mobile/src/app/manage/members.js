import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { api, signedUrl, isAdminRole } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { formatEthiopianDate } from '../../lib/ethiopianDate';
import { C } from '../../lib/theme';
import { Button, Card, Chip, Empty, Input, Loading, Notice, PageHeader, Screen, Select, confirmAsync } from '../../components/ui';
import StaffGuard from '../../components/StaffGuard';
import { displayName } from '../../lib/options';

function MemberAvatar({ path, name }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (path) signedUrl(path).then(setUrl);
  }, [path]);
  if (url) return <Image source={{ uri: url }} style={{ width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: C.gold }} />;
  return (
    <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.navy, borderWidth: 2, borderColor: C.gold, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: C.gold, fontWeight: '700', fontSize: 18 }}>{(name || 'አ').charAt(0)}</Text>
    </View>
  );
}

function Detail({ label, value }) {
  return (
    <Text style={{ fontSize: 12, color: C.slate700, width: '50%', paddingVertical: 3 }}>
      <Text style={{ color: C.slate500 }}>{label}: </Text>
      <Text style={{ fontWeight: '700' }}>{value || '—'}</Text>
    </Text>
  );
}

function MembersList() {
  const { member: me } = useAuth();
  const router = useRouter();
  const [members, setMembers] = useState([]);
  const [tab, setTab] = useState('pending');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await api.from('members').select('*').order('created_at', { ascending: false });
    if (error) setErr(error.message);
    if (data) setMembers(data);
    setLoading(false);
  }, []);

  // ከማስተካከያ ገጽ ሲመለሱ ዝርዝሩ ይታደሳል
  useFocusEffect(
    useCallback(() => {
      load().catch(() => setLoading(false));
    }, [load])
  );

  function canDelete(m) {
    if (m.id === me?.id || m.role === 'main_admin') return false;
    if (me?.role === 'main_admin') return true;
    return isAdminRole(me?.role) && ['member', 'teacher'].includes(m.role || 'member');
  }

  async function remove(m) {
    setErr('');
    setMsg('');
    if (!(await confirmAsync(`"${m.full_name}" ከአባላት ዝርዝር ሙሉ በሙሉ ይጥፋ? የመገኘት መዝገቡና የፈተና ውጤቱም አብሮ ይጠፋል። ይህ ሊመለስ አይችልም።`, 'አጥፋ'))) return;
    const { error } = await api.from('members').delete().eq('id', m.id);
    if (error) return setErr(error.message || 'ማጥፋት አልተቻለም።');
    setMembers((prev) => prev.filter((x) => x.id !== m.id));
    setMsg('አባሉ ተሰርዟል።');
  }

  async function update(id, patch) {
    setErr('');
    setMsg('');
    if (patch.status === 'rejected' && !(await confirmAsync('ይህን አባል ውድቅ ለማድረግ (ለጊዜው ለማገድ) እርግጠኛ ነዎት?', 'አዎ'))) return;
    const { error } = await api.from('members').update(patch).eq('id', id);
    if (error) return setErr(error.message || 'ማዘመን አልተቻለም (main_admin ፈቃድ ሊያስፈልግ ይችላል)።');
    setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
    setMsg('የአባሉ ሁኔታ ተዘምኗል!');
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (tab === 'notif_off') { if (m.notifications_on !== false) return false; }
      else if (tab !== 'all' && m.status !== tab) return false;
      if (!q) return true;
      return [m.full_name, m.email, m.phone, m.telegram].some((v) => (v || '').toLowerCase().includes(q));
    });
  }, [members, tab, search]);

  const pendingCount = members.filter((m) => m.status === 'pending').length;
  const notifOffCount = members.filter((m) => m.notifications_on === false).length;

  return (
      <Screen>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Text style={{ fontSize: 12, color: C.slate600, flex: 1 }}>ጠቅላላ {members.length} • ማጽደቂያ የሚጠብቁ {pendingCount}</Text>
          <Button small title="➕ አዲስ አባል" onPress={() => router.push('/manage/member-form')} />
        </View>
        <Notice msg={msg} err={err} />
        <Input value={search} onChangeText={setSearch} placeholder="በስም፣ በኢሜይል፣ በስልክ ወይም በቴሌግራም ይፈልጉ..." autoCapitalize="none" />
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
          data={[
            { key: 'pending', label: `⏳ የሚጠብቁ (${pendingCount})` },
            { key: 'approved', label: '✅ የጸደቁ' },
            { key: 'rejected', label: '🚫 የታገዱ/ውድቅ' },
            { key: 'notif_off', label: `🔕 ማሳወቂያ ያጠፉ (${notifOffCount})` },
            { key: 'all', label: 'ሁሉም' },
          ]}
          keyExtractor={(t) => t.key}
          renderItem={({ item }) => <Chip label={item.label} active={tab === item.key} onPress={() => setTab(item.key)} />}
        />

        {loading ? (
          <Loading />
        ) : filtered.length === 0 ? (
          <Empty>በዚህ ክፍል ምንም አባል የለም።</Empty>
        ) : (
          filtered.map((m) => {
            const open = expanded === m.id;
            return (
              <Card key={m.id} gold>
                <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                  <MemberAvatar path={m.avatar_path} name={m.full_name} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: C.navy }} numberOfLines={1}>{displayName(m) || 'ስም አልተገለጸም'}</Text>
                    {!!m.added_by && <Text style={{ fontSize: 11, color: C.amberText }}>📋 በአስተዳዳሪ የተመዘገበ (የአፕ አካውንት የለውም)</Text>}
                    <Text style={{ fontSize: 12, color: C.slate600 }} numberOfLines={1}>📧 {m.email || 'ኢሜይል የለም'}</Text>
                    {m.notifications_on === false && (
                      <Text style={{ fontSize: 11, fontWeight: '700', color: C.red || '#b91c1c' }}>🔕 ማሳወቂያ አጥፍቷል{m.notifications_checked_at ? ` (${new Date(m.notifications_checked_at).toLocaleDateString()})` : ''}</Text>
                    )}
                    <Text style={{ fontSize: 12, color: C.slate600 }}>
                      📞 {m.phone || '—'}{m.telegram ? `   ✈️ ${m.telegram}` : ''}{m.age != null ? `   🎂 ዕድሜ፡ ${m.age}` : ''}
                    </Text>
                  </View>
                  <Pressable onPress={() => setExpanded(open ? null : m.id)} style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: C.slate100, borderWidth: 1, borderColor: C.slate300 }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: C.navy }}>{open ? '▲ ዝጋ' : '▼ ዝርዝር'}</Text>
                  </Pressable>
                </View>

                {open && (
                  <View style={{ padding: 10, borderRadius: 12, backgroundColor: C.slate50, borderWidth: 1, borderColor: C.slate200, gap: 8 }}>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                      <Detail label="የክርስትና ስም" value={m.christian_name} />
                      <Detail label="ደብር" value={m.parish} />
                      <Detail label="ሰፈር" value={m.sefer} />
                      <Detail label="ዲቁና/ክህነት" value={m.is_ordained ? 'አዎ' : 'የለም'} />
                      <Detail label="ሁኔታ" value={m.status_type === 'worker' || m.employed ? `ሠራተኛ (${m.work_field || '—'})` : `ተማሪ (${m.school_level || '—'})`} />
                      <Detail label="ልዩ ተሰጥኦ" value={m.talent || m.interests} />
                      <Detail label="የአብነት ቤት" value={m.abinet_school} />
                      <Detail label="የተመዘገበበት ቀን" value={formatEthiopianDate(m.created_at, false)} />
                    </View>
                    {!!m.admin_note && <Text style={{ fontSize: 12, color: C.slate700 }}>🗒️ {m.admin_note}</Text>}
                    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                      {(m.role !== 'main_admin' || me?.role === 'main_admin') && (
                        <Button small variant="outline" title="✏️ መረጃውን አስተካክል" onPress={() => router.push(`/manage/member-form?id=${m.id}`)} />
                      )}
                      {canDelete(m) && <Button small variant="danger" title="🗑️ አጥፋ" onPress={() => remove(m)} />}
                    </View>
                    {m.status === 'approved' && m.id !== me?.id && (
                      <Button small variant="danger" title="🚫 ለጊዜው አግድ / ውድቅ አድርግ" onPress={() => update(m.id, { status: 'rejected' })} style={{ alignSelf: 'flex-end' }} />
                    )}
                  </View>
                )}

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: 1, borderTopColor: C.slate100, paddingTop: 8 }}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {m.status !== 'approved' ? (
                      <Button small variant="success" title={`✅ ${m.status === 'rejected' ? 'መልሰህ አጽድቅ' : 'አጽድቅ'}${m.role === 'teacher' ? ' (መምህር)' : ''}`} onPress={() => update(m.id, { status: 'approved' })} />
                    ) : (
                      <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, backgroundColor: C.greenBg, borderWidth: 1, borderColor: C.greenBorder }}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: C.greenText }}>✅ የጸደቀ አባል</Text>
                      </View>
                    )}
                    {m.status === 'pending' && <Button small variant="danger" title="❌ ውድቅ" onPress={() => update(m.id, { status: 'rejected' })} />}
                  </View>
                  {isAdminRole(me?.role) && m.id !== me.id && m.role !== 'main_admin' && (me.role === 'main_admin' || m.role !== 'admin') && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={{ fontSize: 12, color: C.slate600 }}>ሚና፡</Text>
                      <Select
                        style={{ minWidth: 150, paddingVertical: 6 }}
                        value={m.role || 'member'}
                        onChange={(role) => update(m.id, { role })}
                        options={[
                          { value: 'member', label: 'አባል (Member)' },
                          { value: 'teacher', label: 'መምህር (Teacher)' },
                          ...(me.role === 'main_admin' ? [{ value: 'admin', label: 'አድሚን (Admin)' }] : []),
                        ]}
                      />
                    </View>
                  )}
                </View>
              </Card>
            );
          })
        )}
      </Screen>
  );
}

export default function AdminMembersScreen() {
  return (
    <View style={{ flex: 1 }}>
      <PageHeader title="የአባላት አስተዳደር" subtitle="ማጽደቅ፣ መመዝገብ፣ ማስተካከል፣ ማጥፋት" fallbackHref="/admin" />
      <StaffGuard roles={['admin', 'main_admin']}>
        <MembersList />
      </StaffGuard>
    </View>
  );
}
