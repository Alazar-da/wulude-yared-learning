import { useEffect } from 'react';
import { Text } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { useAuth } from '../../lib/auth';
import { isStaffRole } from '../../lib/supabase';
import { C } from '../../lib/theme';
import Splash from '../../components/Splash';
import { registerForPush, useNotificationTaps } from '../../lib/push';

function Icon({ emoji, focused }) {
  return <Text style={{ fontSize: 18, opacity: focused ? 1 : 0.8 }}>{emoji}</Text>;
}

// ዋናው የታችኛው መምሪያ (BottomNav) — ከመግባት በኋላ ያሉ ገጾች
export default function TabsLayout() {
  const { session, member, loading, memberMissing, signOut } = useAuth();

  const rejected = member?.status === 'rejected';
  useEffect(() => {
    if (rejected) signOut();
  }, [rejected, signOut]);

  // ስልኩን ለማስታወቂያ/ማሳወቂያ push ይመዘግባል
  const memberId = member?.id;
  useEffect(() => {
    if (memberId && !rejected) registerForPush();
  }, [memberId, rejected]);
  useNotificationTaps();

  if (loading) return <Splash />;
  if (!session || rejected) return <Redirect href="/login" />;
  if (memberMissing) return <Redirect href="/register" />;

  const isStaff = isStaffRole(member?.role);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: C.navy, borderTopColor: C.gold, borderTopWidth: 2 },
        tabBarActiveTintColor: C.navy,
        tabBarInactiveTintColor: C.slate200,
        tabBarActiveBackgroundColor: C.gold,
        tabBarItemStyle: { borderRadius: 12, marginHorizontal: 2, marginVertical: 4 },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '700' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'ዋና ገጽ', tabBarIcon: (p) => <Icon emoji="🏠" {...p} /> }} />
      <Tabs.Screen name="library" options={{ title: 'ዜማ/መጻሕፍት', tabBarIcon: (p) => <Icon emoji="📚" {...p} /> }} />
      <Tabs.Screen name="chat" options={{ title: 'መወያያ', tabBarIcon: (p) => <Icon emoji="💬" {...p} /> }} />
      <Tabs.Screen name="quizzes" options={{ title: 'ፈተና', tabBarIcon: (p) => <Icon emoji="📝" {...p} /> }} />
      <Tabs.Screen name="questions" options={{ title: 'ጥያቄ', tabBarIcon: (p) => <Icon emoji="❓" {...p} /> }} />
      <Tabs.Screen name="profile" options={{ title: 'መገለጫ', tabBarIcon: (p) => <Icon emoji="👤" {...p} /> }} />
      <Tabs.Screen
        name="admin"
        options={{ title: 'አስተዳዳሪ', href: isStaff ? undefined : null, tabBarIcon: (p) => <Icon emoji="🛡️" {...p} /> }}
      />
    </Tabs>
  );
}
