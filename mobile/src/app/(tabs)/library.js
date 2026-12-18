import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { api, isStaffRole } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { IS_ADMIN_APP } from '../../lib/variant';
import { loadCache, saveCache } from '../../lib/offlineCache';
import { formatBytes } from '../../lib/files';
import { ZEMA_CATEGORIES, ZEMA_MODES, LIBRARY_KINDS, labelOf, kindInfo, getFavorites } from '../../lib/library';
import { C } from '../../lib/theme';
import { Card, Chip, Empty, Input, PageHeader, Screen } from '../../components/ui';
import { useNetwork } from '../../components/OfflineBanner';

const norm = (t) => String(t || '').toLowerCase();

export default function LibraryScreen() {
  const router = useRouter();
  const { member } = useAuth();
  const { online } = useNetwork();
  const [tab, setTab] = useState('zema');
  const [zema, setZema] = useState(() => loadCache('zema_list', []));
  const [items, setItems] = useState(() => loadCache('library_list', []));
  const [q, setQ] = useState('');
  const [zemaCat, setZemaCat] = useState('all');
  const [kind, setKind] = useState('all');
  const [favs, setFavs] = useState(getFavorites);
  const [refreshing, setRefreshing] = useState(false);

  const isStaff = isStaffRole(member?.role);
  // the member app has no account and may always read
  const allowed = !IS_ADMIN_APP || member?.status === 'approved' || isStaff;

  const load = useCallback(async () => {
    if (!online || !allowed) return;
    try {
      const [z, l] = await Promise.all([
        api.from('zema').select('*').order('title', { ascending: true }),
        api.from('library_items').select('*').order('created_at', { ascending: false }),
      ]);
      if (z.data) {
        setZema(z.data);
        saveCache('zema_list', z.data);
      }
      if (l.data) {
        setItems(l.data);
        saveCache('library_list', l.data);
      }
    } catch {
      // offline
    }
  }, [online, allowed]);

  useFocusEffect(
    useCallback(() => {
      setFavs(getFavorites());
      load();
    }, [load])
  );

  const zemaShown = useMemo(() => {
    const term = norm(q.trim());
    return zema.filter((z) => {
      if (zemaCat === 'fav' && !favs.includes(z.id)) return false;
      if (zemaCat !== 'all' && zemaCat !== 'fav' && z.category !== zemaCat) return false;
      if (!term) return true;
      return [z.title, z.season, z.lyrics, z.notes].some((f) => norm(f).includes(term));
    });
  }, [zema, q, zemaCat, favs]);

  const itemsShown = useMemo(() => {
    const term = norm(q.trim());
    return items.filter((it) => {
      if (kind !== 'all' && it.kind !== kind) return false;
      if (!term) return true;
      return [it.title, it.author, it.description, it.category].some((f) => norm(f).includes(term));
    });
  }, [items, q, kind]);

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  return (
    <View style={{ flex: 1 }}>
      <PageHeader title="የዜማ ቤት እና ቤተ መጻሕፍት" subtitle="ዜማዎች፣ መጻሕፍት፣ ድምፆች እና ሰነዶች" back={false} />
      <View style={{ flexDirection: 'row', backgroundColor: C.navy, paddingHorizontal: 12, paddingBottom: 10, gap: 8 }}>
        {[
          { key: 'zema', label: '🎼 የዜማ ቤት' },
          { key: 'lib', label: '📚 ቤተ መጻሕፍት' },
        ].map((t) => (
          <Pressable
            key={t.key}
            onPress={() => setTab(t.key)}
            style={{ flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: 'center', backgroundColor: tab === t.key ? C.gold : 'rgba(255,255,255,0.08)' }}
          >
            <Text style={{ fontWeight: '700', fontSize: 13, color: tab === t.key ? C.navy : C.slate200 }}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.navy} />}>
        {!allowed ? (
          <Card style={{ alignItems: 'center', borderWidth: 2, borderColor: '#fcd34d', padding: 24 }}>
            <Text style={{ fontSize: 26 }}>⏳</Text>
            <Text style={{ fontSize: 16, fontWeight: '700', color: C.navy }}>አካውንትዎ ማጽደቅ ይጠብቃል</Text>
            <Text style={{ fontSize: 12, color: C.slate600, textAlign: 'center' }}>
              አስተዳዳሪው አባልነትዎን እንዳጸደቀ የዜማ ቤቱና ቤተ መጻሕፍቱ ይከፈቱልዎታል።
            </Text>
          </Card>
        ) : (
          <>
            <Input value={q} onChangeText={setQ} placeholder={tab === 'zema' ? '🔍 ዜማ፣ ዘመን ወይም ግጥም ይፈልጉ...' : '🔍 ርዕስ ወይም ደራሲ ይፈልጉ...'} />

            {tab === 'zema' ? (
              <>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  <Chip label="ሁሉም" active={zemaCat === 'all'} onPress={() => setZemaCat('all')} />
                  <Chip label="⭐ የተወደዱ" active={zemaCat === 'fav'} onPress={() => setZemaCat('fav')} />
                  {ZEMA_CATEGORIES.map((c) => (
                    <Chip key={c.value} label={c.label} active={zemaCat === c.value} onPress={() => setZemaCat(c.value)} />
                  ))}
                </View>
                {zemaShown.length === 0 ? (
                  <Empty>{zema.length === 0 ? 'ገና የተጨመረ ዜማ የለም።' : 'የሚመሳሰል ዜማ አልተገኘም።'}</Empty>
                ) : (
                  zemaShown.map((z) => (
                    <Pressable key={z.id} onPress={() => router.push(`/zema/${z.id}`)}>
                      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' }}>
                          <Text style={{ fontSize: 18 }}>{z.audio_path ? '🎵' : '📜'}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 14, fontWeight: '700', color: C.navy }} numberOfLines={1}>
                            {favs.includes(z.id) ? '⭐ ' : ''}{z.title}
                          </Text>
                          <Text style={{ fontSize: 11, color: C.slate500 }} numberOfLines={1}>
                            {[labelOf(ZEMA_CATEGORIES, z.category), labelOf(ZEMA_MODES, z.mode), z.season].filter(Boolean).join(' • ')}
                            {!z.published ? ' • (ያልተለቀቀ)' : ''}
                          </Text>
                        </View>
                        <Text style={{ color: C.slate400, fontWeight: '700' }}>→</Text>
                      </Card>
                    </Pressable>
                  ))
                )}
              </>
            ) : (
              <>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  <Chip label="ሁሉም" active={kind === 'all'} onPress={() => setKind('all')} />
                  {LIBRARY_KINDS.map((k) => (
                    <Chip key={k.value} label={`${k.icon} ${k.label}`} active={kind === k.value} onPress={() => setKind(k.value)} />
                  ))}
                </View>
                {itemsShown.length === 0 ? (
                  <Empty>{items.length === 0 ? 'ገና የተጨመረ መጽሐፍ ወይም ፋይል የለም።' : 'የሚመሳሰል አልተገኘም።'}</Empty>
                ) : (
                  itemsShown.map((it) => (
                    <Pressable key={it.id} onPress={() => router.push(`/library/${it.id}`)}>
                      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <View style={{ width: 42, height: 52, borderRadius: 8, backgroundColor: C.goldSoft, borderWidth: 1, borderColor: C.gold, alignItems: 'center', justifyContent: 'center' }}>
                          <Text style={{ fontSize: 20 }}>{kindInfo(it.kind).icon}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 14, fontWeight: '700', color: C.navy }} numberOfLines={2}>{it.title}</Text>
                          <Text style={{ fontSize: 11, color: C.slate500 }} numberOfLines={1}>
                            {[it.author, it.category, formatBytes(it.file_size)].filter(Boolean).join(' • ')}
                          </Text>
                        </View>
                        <Text style={{ color: C.slate400, fontWeight: '700' }}>→</Text>
                      </Card>
                    </Pressable>
                  ))
                )}
              </>
            )}
          </>
        )}
      </Screen>
    </View>
  );
}
