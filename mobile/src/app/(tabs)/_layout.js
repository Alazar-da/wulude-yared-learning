import { useEffect } from 'react';
import { AppState, Text } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../lib/auth';
import { isStaffRole } from '../../lib/api';
import { C } from '../../lib/theme';
import Splash from '../../components/Splash';
import { registerForPush, reportNotificationStatus, useNotificationTaps } from '../../lib/push';

function Icon({ emoji, focused }) {
  return <Text style={{ fontSize: 18, opacity: focused ? 1 : 0.8 }}>{emoji}</Text>;
}

// ዋናው የታችኛው መምሪያ (BottomNav) — ከመግባት በኋላ ያሉ ገጾች
export default function TabsLayout() {
  const { session, member, loading, memberMissing, signOut } = useAuth();
  const insets = useSafeAreaInsets();

  const rejected = member?.status === 'rejected';
  useEffect(() => {
    if (rejected) signOut();
  }, [rejected, signOut]);

  // ስልኩን ለማስታወቂያ/ማሳወቂያ push ይመዘግባል
  const memberId = member?.id;
  useEffect(() => {
    if (memberId && !rejected) registerForPush();
  }, [memberId, rejected]);
  // ተመልሶ ሲከፈት — በስልኩ ቅንብር ማሳወቂያ ከጠፋ/ከበራ ለአስተዳዳሪው ይታያል
  useEffect(() => {
    if (!memberId || rejected) return undefined;
    const sub = AppState.addEventListener('change', (s) => s === 'active' && reportNotificationStatus());
    return () => sub.remove();
  }, [memberId, rejected]);
  useNotificationTaps();

  if (loading) return <Splash />;
  if (!session || rejected) return <Redirect href="/login" />;
  if (memberMissing) return <Redirect href="/register" />;
  // አዲስ አባላት አስተዳዳሪው እስኪያጸድቃቸው ይጠብቃሉ
  if (member && member.status !== 'approved') return <Redirect href="/pending" />;

  const isStaff = isStaffRole(member?.role);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // ቁመቱ በቂ ካልሆነ የታቦቹ ስሞች ይቆረጣሉ
        tabBarStyle: { backgroundColor: C.navy, borderTopColor: C.gold, borderTopWidth: 2, height: 64 + insets.bottom, paddingBottom: insets.bottom },
        tabBarActiveTintColor: C.navy,
        tabBarInactiveTintColor: C.slate200,
        tabBarActiveBackgroundColor: C.gold,
        tabBarItemStyle: { borderRadius: 12, marginHorizontal: 2, marginVertical: 5, paddingVertical: 2 },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '700' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'ዋና ገጽ', tabBarIcon: (p) => <Icon emoji="🏠" {...p} /> }} />
      <Tabs.Screen name="library" options={{ title: 'መጻሕፍት', tabBarIcon: (p) => <Icon emoji="📚" {...p} /> }} />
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
