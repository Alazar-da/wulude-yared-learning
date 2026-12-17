import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

const STORAGE_KEY = 'wulude_sunday_alarm_enabled';
const CHANNEL = 'sunday-reminders';
const IDS = ['wy-sunday-1330', 'wy-sunday-1400'];

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export function isAlarmEnabled() {
  try {
    return globalThis.localStorage?.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function setFlag(v) {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, v ? 'true' : 'false');
  } catch {
    // ignore
  }
}

// የእሑድ 7:30 እና 8:00 (የኢትዮጵያ ሰዓት) ማስታወሻ — ሳምንታዊ
export async function enableSundayAlarms() {
  if (Platform.OS === 'web') {
    return { ok: false, message: 'ማስታወሻ ደወል በስልክ አፑ ላይ ብቻ ይሠራል።' };
  }
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'የእሑድ ማስታወሻ',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const { status: existing } = await Notifications.getPermissionsAsync();
  const final = existing === 'granted' ? existing : (await Notifications.requestPermissionsAsync()).status;
  if (final !== 'granted') {
    return { ok: false, message: 'የማስታወቂያ (Notification) ፈቃድ አልተሰጠም።' };
  }

  await disableSundayAlarms();
  await Notifications.scheduleNotificationAsync({
    identifier: IDS[0],
    content: {
      title: 'ውሉደ ያሬድ ዘ-ጃቴ — የእሁድ መርሐ ግብር',
      body: 'ከ30 ደቂቃ በኋላ (8:00 ሰዓት) የእሁድ ትምህርታችን ይጀምራል!',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      weekday: 1, // 1 = እሑድ
      hour: 13,
      minute: 30,
      channelId: CHANNEL,
    },
  });
  await Notifications.scheduleNotificationAsync({
    identifier: IDS[1],
    content: {
      title: 'ውሉደ ያሬድ ዘ-ጃቴ — ሰዓቱ ደርሷል!',
      body: 'የእሁድ መርሐ ግብር (8:00 ሰዓት) አሁን ይጀምራል።',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      weekday: 1,
      hour: 14,
      minute: 0,
      channelId: CHANNEL,
    },
  });
  setFlag(true);
  return { ok: true, message: 'የእሁድ 7:30 እና 8:00 ማስታወሻ ደወል ተሞልቷል!' };
}

export async function disableSundayAlarms() {
  if (Platform.OS !== 'web') {
    for (const id of IDS) {
      await Notifications.cancelScheduledNotificationAsync(id);
    }
  }
  setFlag(false);
}
