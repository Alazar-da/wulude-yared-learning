import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';
import { useRouter, useSegments } from 'expo-router';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { loadCache, saveCache } from '../lib/offlineCache';
import { formatEthiopianDate } from '../lib/ethiopianDate';
import { C } from '../lib/theme';
import { Empty, PageHeader, Screen } from '../components/ui';
import { useNetwork } from '../components/OfflineBanner';

const ICONS = { announcement: '📢', zema: '🎼', library: '📚', approval: '🎉', answer: '💬', gathering: '🤝', general: '🔔' };

export default function NotificationsScreen() {
  const router = useRouter();
  const { member } = useAuth();
  const { online } = useNetwork();
  const [list, setList] = useState(() => loadCache('notifications', []));
  const [read, setRead] = useState(() => new Set(loadCache('notification_reads', [])));
  const [refreshing, setRefreshing] = useState(false);

  const inTab = useSegments()[0] === '(tabs)';

  const load = useCallback(async () => {
    if (!online) return;
    try {
      const [n, r] = await Promise.all([
        api.from('notifications').select('*').order('created_at', { ascending: false }).limit(50),
        // the member app keeps what was read on the phone only
        member?.id ? api.from('notification_reads').select('notification_id').eq('member_id', member.id).limit(500) : { data: null },
      ]);
      if (n.data) {
        setList(n.data);
        saveCache('notifications', n.data);
      }
      if (r.data) {
        const ids = r.data.map((x) => x.notification_id);
        setRead(new Set(ids));
        saveCache('notification_reads', ids);
      }
    } catch {
      // offline
    }
  }, [online, member?.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function markRead(n) {
    if (read.has(n.id)) return;
    const next = new Set(read).add(n.id);
    setRead(next);
    saveCache('notification_reads', [...next]);
    if (!member?.id) return;
    await api.from('notification_reads').upsert({ notification_id: n.id, member_id: member.id }, { ignoreDuplicates: true });
  }

  async function markAll() {
    const all = new Set([...read, ...list.map((n) => n.id)]);
    setRead(all);
    saveCache('notification_reads', [...all]);
    if (member?.id) await api.rpc('mark_all_notifications_read');
  }

  const unread = list.filter((n) => !read.has(n.id)).length;

  return (
    <View style={{ flex: 1 }}>
      <PageHeader
        title="ማሳወቂያዎች"
        back={!inTab}
        subtitle={unread ? `${unread} ያልተነበቡ` : 'ሁሉም ተነብበዋል'}
        right={
          unread > 0 ? (
            <Pressable onPress={markAll} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(212,175,55,0.5)' }}>
              <Text style={{ color: C.gold, fontSize: 11, fontWeight: '700' }}>✓ ሁሉንም አንብቤአለሁ</Text>
            </Pressable>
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
        {list.length === 0 ? (
          <Empty>ገና ምንም ማሳወቂያ የለም።</Empty>
        ) : (
          list.map((n) => {
            const isNew = !read.has(n.id);
            return (
              <Pressable
                key={n.id}
                onPress={() => {
                  markRead(n);
                  if (n.link && n.link.startsWith('/')) router.push(n.link);
                }}
                style={{
                  flexDirection: 'row',
                  gap: 12,
                  padding: 14,
                  borderRadius: 16,
                  backgroundColor: isNew ? C.white : C.slate50,
                  borderWidth: isNew ? 2 : 1,
                  borderColor: isNew ? C.gold : C.slate200,
                }}
              >
                <Text style={{ fontSize: 22 }}>{ICONS[n.kind] || ICONS.general}</Text>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ fontSize: 14, fontWeight: isNew ? '800' : '600', color: C.navy }}>{n.title}</Text>
                  {!!n.body && <Text style={{ fontSize: 13, color: C.slate600 }} numberOfLines={3}>{n.body}</Text>}
                  <Text style={{ fontSize: 11, color: C.slate400 }}>{formatEthiopianDate(n.created_at, false)}</Text>
                </View>
                {isNew && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.red, marginTop: 4 }} />}
              </Pressable>
            );
          })
        )}
      </Screen>
    </View>
  );
}
