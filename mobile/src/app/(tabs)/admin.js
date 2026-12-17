import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { supabase, isStaffRole } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { C } from '../../lib/theme';
import { PageHeader, Screen } from '../../components/ui';

export default function AdminHub() {
  const router = useRouter();
  const { member } = useAuth();
  const [stats, setStats] = useState({ pending: 0, total: 0, posts: 0, quizzes: 0 });

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const [p, t, po, q] = await Promise.all([
            supabase.from('members').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
            supabase.from('members').select('id', { count: 'exact', head: true }),
            supabase.from('posts').select('id', { count: 'exact', head: true }),
            supabase.from('quizzes').select('id', { count: 'exact', head: true }),
          ]);
          setStats({ pending: p.count || 0, total: t.count || 0, posts: po.count || 0, quizzes: q.count || 0 });
        } catch {
          // offline
        }
      })();
    }, [])
  );

  if (!isStaffRole(member?.role)) return <Redirect href="/" />;

  const cards = [
    { href: '/manage/members', icon: '👥', title: 'የአባላት አስተዳደር', desc: 'ማጽደቅ፣ አዲስ መመዝገብ፣ ማስተካከል፣ ማጥፋት', badge: stats.pending > 0 ? `${stats.pending} አዲስ` : null },
    { href: '/manage/posts', icon: '🖼️', title: 'አዲስ ልጥፍ / ፖስተር / ድምፅ', desc: 'ፖስተር፣ ፎቶ ወይም የድምፅ ትምህርት ይልቀቁ', badge: `${stats.posts}` },
    { href: '/manage/gatherings', icon: '🤝', title: 'ስብሰባዎች እና መገኘት', desc: 'ስብሰባ ፍጠር፣ መገኘት ያዝ፣ ሪፖርት እይ', badge: null },
    { href: '/manage/announcements', icon: '📢', title: 'ማስታወቂያዎች', desc: 'ማስታወቂያ አውጣ፣ ሰካ፣ ወደ ስልክ ላክ', badge: null },
    { href: '/manage/notify', icon: '🔔', title: 'ማሳወቂያ መላኪያ', desc: 'አጭር መልዕክት ወደ አባላት ስልክ', badge: null },
    { href: '/manage/zema', icon: '🎼', title: 'የዜማ ቤት', desc: 'ዜማ፣ ግጥም፣ ድምፅ እና ምልክት ይጨምሩ', badge: null },
    { href: '/manage/library', icon: '📚', title: 'ቤተ መጻሕፍት', desc: 'መጻሕፍት፣ ድምፆች፣ ቪዲዮ እና ሰነዶች ይጫኑ', badge: null },
    { href: '/manage/quizzes', icon: '📝', title: 'ፈተና መፍጠሪያ', desc: 'ምርጫ፣ እውነት/ሐሰት እና አጭር መልስ ያዘጋጁ', badge: `${stats.quizzes}` },
    { href: '/manage/analytics', icon: '📊', title: 'የማኅበሩ ትንታኔ (Analytics)', desc: 'የአባላት ስብጥር፣ ተሰጥኦ እና እንቅስቃሴ', badge: `${stats.total} አባላት` },
    { href: '/schedule', icon: '🗓️', title: 'የመርሐ ግብር ማስተካከያ', desc: 'የእሑድ ሰዓታት እና ልዩ መርሐ ግብሮችን ይጨምሩ', badge: null },
    { href: '/questions', icon: '❓', title: 'ጥያቄዎችን መመለሻ', desc: 'ከአባላት የቀረቡ ጥያቄዎችን ይመልሱ', badge: null },
  ];

  return (
    <View style={{ flex: 1 }}>
      <PageHeader title="የአስተዳዳሪ ማዕከል (Admin Hub)" subtitle={member?.role ? `ሚና፡ ${member.role}` : 'የማኅበሩ አስተዳደር'} back={false} />
      <Screen>
        {cards.map((c) => (
          <Pressable
            key={c.href}
            onPress={() => router.push(c.href)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.white, borderRadius: 16, borderWidth: 2, borderColor: 'rgba(212,175,55,0.4)', padding: 14 }}
          >
            <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 20 }}>{c.icon}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: C.navy }}>{c.title}</Text>
              <Text style={{ fontSize: 12, color: C.slate600 }} numberOfLines={1}>{c.desc}</Text>
            </View>
            {!!c.badge && (
              <View style={{ backgroundColor: 'rgba(212,175,55,0.25)', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: C.navy }}>{c.badge}</Text>
              </View>
            )}
            <Text style={{ color: C.slate400, fontWeight: '700' }}>→</Text>
          </Pressable>
        ))}
      </Screen>
    </View>
  );
}
