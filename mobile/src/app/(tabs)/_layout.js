import { useEffect } from 'react';
import { Text } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../lib/auth';
import { isStaffRole } from '../../lib/api';
import { C } from '../../lib/theme';
import Splash from '../../components/Splash';
import { registerForPush, useNotificationTaps } from '../../lib/push';
import { IS_ADMIN_APP } from '../../lib/variant';

function Icon({ emoji, focused }) {
  return <Text style={{ fontSize: 18, opacity: focused ? 1 : 0.8 }}>{emoji}</Text>;
}

const tabBar = (insets) => ({
  headerShown: false,
  // ቁመቱ በቂ ካልሆነ የታቦቹ ስሞች ይቆረጣሉ
  tabBarStyle: { backgroundColor: C.navy, borderTopColor: C.gold, borderTopWidth: 2, height: 64 + insets.bottom, paddingBottom: insets.bottom },
  tabBarActiveTintColor: C.navy,
  tabBarInactiveTintColor: C.slate200,
  tabBarActiveBackgroundColor: C.gold,
  tabBarItemStyle: { borderRadius: 12, marginHorizontal: 2, marginVertical: 5, paddingVertical: 2 },
  tabBarLabelStyle: { fontSize: 10, fontWeight: '700' },
});
const HIDDEN = { href: null };

// የአባላት አፕ፡ መግባት (login) አያስፈልገውም
function MemberTabs() {
  const insets = useSafeAreaInsets();
  useEffect(() => {
    registerForPush(); // ለሁሉም የሚላኩ ማሳወቂያዎች
  }, []);
  useNotificationTaps();
  return (
    <Tabs screenOptions={tabBar(insets)}>
      <Tabs.Screen name="index" options={{ title: 'ዋና ገጽ', tabBarIcon: (p) => <Icon emoji="🏠" {...p} /> }} />
      <Tabs.Screen name="library" options={{ title: 'ዜማ/መጻሕፍት', tabBarIcon: (p) => <Icon emoji="📚" {...p} /> }} />
      <Tabs.Screen name="events" options={{ title: 'ስብሰባዎች', tabBarIcon: (p) => <Icon emoji="🤝" {...p} /> }} />
      <Tabs.Screen name="questions" options={{ title: 'ጥያቄ/መልስ', tabBarIcon: (p) => <Icon emoji="❓" {...p} /> }} />
      <Tabs.Screen name="alerts" options={{ title: 'ማሳወቂያ', tabBarIcon: (p) => <Icon emoji="🔔" {...p} /> }} />
      <Tabs.Screen name="chat" options={HIDDEN} />
      <Tabs.Screen name="quizzes" options={HIDDEN} />
      <Tabs.Screen name="profile" options={HIDDEN} />
      <Tabs.Screen name="admin" options={HIDDEN} />
    </Tabs>
  );
}

// የአስተዳዳሪ አፕ፡ በ .env ውስጥ ባለው የተጠቃሚ ስም እና የይለፍ ቃል ብቻ ይገባል
function AdminTabs() {
  const { session, member, loading } = useAuth();
  const insets = useSafeAreaInsets();
  const memberId = member?.id;
  useEffect(() => {
    if (memberId) registerForPush();
  }, [memberId]);
  useNotificationTaps();

  if (loading) return <Splash />;
  if (!session || (member && !isStaffRole(member.role))) return <Redirect href="/login" />;
  if (!member) return <Splash />;

  return (
    <Tabs screenOptions={tabBar(insets)} initialRouteName="admin">
      <Tabs.Screen name="admin" options={{ title: 'አስተዳደር', tabBarIcon: (p) => <Icon emoji="🛡️" {...p} /> }} />
      <Tabs.Screen name="index" options={{ title: 'ዋና ገጽ', tabBarIcon: (p) => <Icon emoji="🏠" {...p} /> }} />
      <Tabs.Screen name="library" options={{ title: 'ዜማ/መጻሕፍት', tabBarIcon: (p) => <Icon emoji="📚" {...p} /> }} />
      <Tabs.Screen name="questions" options={{ title: 'ጥያቄዎች', tabBarIcon: (p) => <Icon emoji="❓" {...p} /> }} />
      <Tabs.Screen name="events" options={HIDDEN} />
      <Tabs.Screen name="alerts" options={HIDDEN} />
      <Tabs.Screen name="chat" options={HIDDEN} />
      <Tabs.Screen name="quizzes" options={HIDDEN} />
      <Tabs.Screen name="profile" options={HIDDEN} />
    </Tabs>
  );
}

export default function TabsLayout() {
  return IS_ADMIN_APP ? <AdminTabs /> : <MemberTabs />;
}
