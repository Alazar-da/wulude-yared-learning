import { useEffect, useState, useCallback } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { useFocusEffect, useRouter } from 'expo-router';
import { api } from './api';
import { loadCache } from './offlineCache';
import './alarms'; // የማሳወቂያ handler (ፊት ለፊት ሲሆንም እንዲታይ)

export const PUSH_CHANNEL = 'announcements';
const TOKEN_KEY = 'wy_push_token';

// ስልኩን ለ push ማሳወቂያ ይመዘግባል (ፈቃድ ይጠይቃል)። EAS projectId ያስፈልጋል።
export async function registerForPush() {
  if (Platform.OS === 'web') return null;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(PUSH_CHANNEL, {
        name: 'ማስታወቂያዎች እና ማሳወቂያዎች',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    const { status: existing } = await Notifications.getPermissionsAsync();
    const status = existing === 'granted' ? existing : (await Notifications.requestPermissionsAsync()).status;
    api.rpc('set_notification_status', { p_on: status === 'granted' }).catch(() => {});
    if (status !== 'granted') return null;

    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) {
      console.warn('Push: EAS projectId የለም — `eas init` ያሂዱ።');
      return null;
    }
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    const { error } = await api.rpc('register_push_token', { p_token: token, p_platform: Platform.OS });
    if (error) return null;
    globalThis.localStorage?.setItem(TOKEN_KEY, token);
    return token;
  } catch {
    return null;
  }
}

// ተጠቃሚው ማሳወቂያን በስልኩ ካጠፋ አስተዳዳሪው እንዲያይ ይዘግባል (ፈቃድ አይጠይቅም)
export async function reportNotificationStatus() {
  if (Platform.OS === 'web') return;
  try {
    const { status } = await Notifications.getPermissionsAsync();
    await api.rpc('set_notification_status', { p_on: status === 'granted' });
  } catch {
    // ignore
  }
}

// ከመውጣት (sign out) በፊት — ይህ ስልክ ማሳወቂያ መቀበሉን ያቆማል
export async function unregisterPush() {
  try {
    const token = globalThis.localStorage?.getItem(TOKEN_KEY);
    if (token) await api.from('push_tokens').delete().eq('token', token);
    globalThis.localStorage?.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

// ማሳወቂያው ሲነካ ወደሚመለከተው ገጽ ይወስዳል
export function useNotificationTaps() {
  const router = useRouter();
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const go = (response) => {
      const link = response?.notification?.request?.content?.data?.link;
      if (typeof link === 'string' && link.startsWith('/')) router.push(link);
    };
    const last = Notifications.getLastNotificationResponse?.();
    if (last) {
      go(last);
      Notifications.clearLastNotificationResponse?.();
    }
    const sub = Notifications.addNotificationResponseReceivedListener(go);
    return () => sub.remove();
  }, [router]);
}

// ያልተነበቡ ማሳወቂያዎች ብዛት (ደወሉ ላይ የሚታየው)
export function useUnreadCount(memberId) {
  const [count, setCount] = useState(0);
  const refresh = useCallback(async () => {
    try {
      const [n, r] = await Promise.all([
        api.from('notifications').select('id').order('created_at', { ascending: false }).limit(50),
        // the member app keeps what was read on the phone (see notifications.js)
        memberId
          ? api.from('notification_reads').select('notification_id').eq('member_id', memberId).limit(500)
          : { data: loadCache('notification_reads', []).map((id) => ({ notification_id: id })) },
      ]);
      if (n.error || r.error) return;
      const read = new Set((r.data || []).map((x) => x.notification_id));
      setCount((n.data || []).filter((x) => !read.has(x.id)).length);
    } catch {
      // offline
    }
  }, [memberId]);
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );
  return { count, refresh };
}
