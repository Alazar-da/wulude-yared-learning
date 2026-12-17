import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { loadCache } from '../lib/offlineCache';
import { C } from '../lib/theme';
import { Empty, PageHeader, Screen } from '../components/ui';
import { AnnouncementCard, fetchAnnouncements } from '../components/Announcements';
import { useNetwork } from '../components/OfflineBanner';

export default function AnnouncementsScreen() {
  const { online } = useNetwork();
  const [list, setList] = useState(() => loadCache('announcements', []));
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!online) return;
    const l = await fetchAnnouncements();
    if (l) setList(l);
  }, [online]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <View style={{ flex: 1 }}>
      <PageHeader title="ማስታወቂያዎች" subtitle="ከማኅበሩ የሚወጡ መልዕክቶች" />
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
        {list.length === 0 ? <Empty>አሁን ምንም ማስታወቂያ የለም።</Empty> : list.map((a) => <AnnouncementCard key={a.id} a={a} />)}
      </Screen>
    </View>
  );
}
