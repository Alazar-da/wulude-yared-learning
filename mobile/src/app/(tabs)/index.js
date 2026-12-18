import { useCallback, useEffect, useState } from 'react';
import { ImageBackground, Pressable, RefreshControl, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, isStaffRole } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { IS_ADMIN_APP } from '../../lib/variant';
import { loadCache, saveCache } from '../../lib/offlineCache';
import { formatEthiopianDate, formatEthiopianTime, getNextSundayIso } from '../../lib/ethiopianDate';
import { C } from '../../lib/theme';
import PostFeed from '../../components/PostFeed';
import { Screen } from '../../components/ui';
import { Logo } from '../../components/Splash';
import { useNetwork } from '../../components/OfflineBanner';
import { AnnouncementCard, fetchAnnouncements } from '../../components/Announcements';
import { useUnreadCount } from '../../lib/push';
import { displayName } from '../../lib/options';

const PATTERN = require('../../../assets/brand/pattern-navy.jpg');

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { member, refreshMember } = useAuth();
  const { online } = useNetwork();
  const [posts, setPosts] = useState(() => loadCache('home_posts', []));
  const [nextSchedule, setNextSchedule] = useState(() => loadCache('home_schedule', null));
  const [pendingCount, setPendingCount] = useState(() => loadCache('home_pending_count', 0));
  const [refreshing, setRefreshing] = useState(false);
  const [announcements, setAnnouncements] = useState(() => loadCache('announcements', []));
  const { count: unread, refresh: refreshUnread } = useUnreadCount(member?.id);

  const isStaff = isStaffRole(member?.role);

  const load = useCallback(async () => {
    if (!online) return;
    try {
      const todayIso = new Date().toISOString().slice(0, 10);
      const [postsRes, schedRes] = await Promise.all([
        api.from('posts').select('*').order('created_at', { ascending: false }).limit(40),
        api
          .from('schedule_changes')
          .select('*')
          .gte('lesson_date', todayIso)
          .order('lesson_date', { ascending: true })
          .limit(1)
          .maybeSingle(),
      ]);
      fetchAnnouncements().then((l) => l && setAnnouncements(l));
      if (postsRes.data) {
        setPosts(postsRes.data);
        saveCache('home_posts', postsRes.data);
      }
      setNextSchedule(schedRes.data || null);
      saveCache('home_schedule', schedRes.data || null);

      if (isStaff) {
        const { count } = await api
          .from('members')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'pending');
        if (typeof count === 'number') {
          setPendingCount(count);
          saveCache('home_pending_count', count);
        }
      }
    } catch {
      // offline — የተቀመጠው ይታያል
    }
  }, [online, isStaff]);

  useEffect(() => {
    load();
  }, [load]);

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([refreshMember(), load(), refreshUnread()]);
    setRefreshing(false);
  }

  const sundayIso = nextSchedule?.lesson_date || getNextSundayIso();
  const ethSundayDate = formatEthiopianDate(sundayIso, true);
  const ethSundayTime = formatEthiopianTime(nextSchedule?.start_time || '14:00:00');

  return (
    <View style={{ flex: 1, backgroundColor: C.cream }}>
      <ImageBackground source={PATTERN} resizeMode="repeat" style={{ backgroundColor: C.navy, borderBottomWidth: 2, borderBottomColor: C.gold, paddingTop: insets.top + 10, paddingBottom: 12, paddingHorizontal: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 1 }}>
            <Logo size={44} />
            <View style={{ flexShrink: 1 }}>
              <Text style={{ color: C.gold, fontWeight: '700', fontSize: 16 }} numberOfLines={1}>ውሉደ ያሬድ ዘ-ጃቴ</Text>
              <Text style={{ color: C.slate300, fontSize: 11 }} numberOfLines={1}>{member ? `ሰላም ${displayName(member)}` : 'የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል ዲያቆናት ማኅበር'}</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Link href="/schedule" asChild>
              <Pressable style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(212,175,55,0.5)' }}>
                <Text style={{ color: C.gold, fontSize: 12, fontWeight: '700' }}>📅 መርሐ ግብር</Text>
              </Pressable>
            </Link>
            <Link href={IS_ADMIN_APP ? '/notifications' : '/alerts'} asChild>
              <Pressable accessibilityLabel="ማሳወቂያዎች" style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(212,175,55,0.5)', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 17 }}>🔔</Text>
                {unread > 0 && (
                  <View style={{ position: 'absolute', top: -5, right: -5, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
                    <Text style={{ color: C.white, fontSize: 10, fontWeight: '800' }}>{unread > 9 ? '9+' : unread}</Text>
                  </View>
                )}
              </Pressable>
            </Link>
          </View>
        </View>
      </ImageBackground>

      <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.navy} />}>
        {isStaff && pendingCount > 0 && (
          <Link href="/manage/members" asChild>
            <Pressable style={{ borderRadius: 16, backgroundColor: C.amberBg, borderWidth: 2, borderColor: C.amberBorder, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ fontSize: 20 }}>🔔</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#78350f' }}>{pendingCount} አዲስ አባል(ት) ማጽደቅ ይጠብቃሉ</Text>
                <Text style={{ fontSize: 12, color: C.amberText }}>ሙሉ ስማቸውንና ፕሮፋይላቸውን አይተው ለማጽደቅ ይጫኑ →</Text>
              </View>
              <View style={{ backgroundColor: '#d97706', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
                <Text style={{ color: C.white, fontWeight: '700', fontSize: 12 }}>{pendingCount}</Text>
              </View>
            </Pressable>
          </Link>
        )}

        {member?.status === 'pending' && (
          <View style={{ borderRadius: 16, backgroundColor: 'rgba(15,32,66,0.05)', borderWidth: 1, borderColor: C.gold, padding: 12 }}>
            <Text style={{ fontSize: 12, color: C.navy }}>
              ⏳ <Text style={{ fontWeight: '700' }}>አካውንትዎ በአስተዳዳሪ እየታየ ነው፦</Text> አሁን ዋና ገጽ፣ መርሐ ግብር እና መወያያ መጠቀም ይችላሉ፤ ሲጸድቅልዎ ሙሉ ፈተናዎች ይከፈታሉ።
            </Text>
          </View>
        )}

        <Link href="/schedule" asChild>
          <Pressable style={{ borderRadius: 16, backgroundColor: C.white, borderWidth: 2, borderColor: 'rgba(15,32,66,0.15)', padding: 14, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: C.gold }}>🗓️ የቀጣይ እሑድ መርሐ ግብር</Text>
              <Text style={{ fontSize: 14, fontWeight: '700', color: C.navy }}>{ethSundayDate} • {ethSundayTime}</Text>
              {!!nextSchedule?.note && (
                <Text style={{ fontSize: 12, color: C.slate600 }} numberOfLines={1}>{nextSchedule.note}</Text>
              )}
            </View>
            <View style={{ backgroundColor: C.slate100, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: C.navy }}>ዝርዝር →</Text>
            </View>
          </Pressable>
        </Link>

        <Link href={IS_ADMIN_APP ? '/manage/gatherings' : '/events'} asChild>
          <Pressable style={{ borderRadius: 16, backgroundColor: C.navy, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Text style={{ fontSize: 20 }}>🤝</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: C.gold }}>ስብሰባዎች</Text>
              <Text style={{ fontSize: 12, color: C.slate200 }}>የሚመጡ ስብሰባዎች እና መርሐ ግብሮች</Text>
            </View>
            <Text style={{ color: C.gold, fontWeight: '700' }}>→</Text>
          </Pressable>
        </Link>

        {announcements.length > 0 && (
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: C.navy }}>📢 ማስታወቂያዎች</Text>
              <Link href="/announcements" asChild>
                <Pressable>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: C.navy, textDecorationLine: 'underline' }}>ሁሉንም ተመልከት ({announcements.length}) →</Text>
                </Pressable>
              </Link>
            </View>
            {announcements.slice(0, 2).map((a) => (
              <Link key={a.id} href="/announcements" asChild>
                <Pressable>
                  <AnnouncementCard a={a} compact />
                </Pressable>
              </Link>
            ))}
          </View>
        )}

        <PostFeed
          posts={posts}
          isStaff={isStaff}
          onDeleted={(id) => {
            const next = posts.filter((p) => p.id !== id);
            setPosts(next);
            saveCache('home_posts', next);
          }}
        />
      </Screen>
    </View>
  );
}
