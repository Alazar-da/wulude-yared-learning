const STORAGE_KEY = 'wulude_sunday_alarm_enabled';

export function isAlarmEnabled() {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(STORAGE_KEY) === 'true';
}

export async function enableSundayAlarms() {
  if (typeof window === 'undefined') return { ok: false, message: '' };

  const capLN = window?.Capacitor?.Plugins?.LocalNotifications;

  if (capLN) {
    const perm = await capLN.requestPermissions();
    if (perm?.display !== 'granted') {
      return { ok: false, message: 'የማስታወቂያ (Notification) ፈቃድ አልተሰጠም።' };
    }

    await capLN.cancel({ notifications: [{ id: 801 }, { id: 802 }] });
    await capLN.schedule({
      notifications: [
        {
          id: 801,
          title: 'ውሉደ ያሬድ ዘ-ጃቴ — የእሁድ መርሐ ግብር',
          body: 'ከ30 ደቂቃ በኋላ (8:00 ሰዓት) የእሁድ ትምህርታችን ይጀምራል!',
          schedule: { on: { weekday: 1, hour: 13, minute: 30 }, allowWhileIdle: true },
        },
        {
          id: 802,
          title: 'ውሉደ ያሬድ ዘ-ጃቴ — ሰዓቱ ደርሷል!',
          body: 'የእሁድ መርሐ ግብር (8:00 ሰዓት) አሁን ይጀምራል።',
          schedule: { on: { weekday: 1, hour: 14, minute: 0 }, allowWhileIdle: true },
        },
      ],
    });

    localStorage.setItem(STORAGE_KEY, 'true');
    return { ok: true, message: 'የእሁድ 7:30 እና 8:00 ማስታወሻ ደወል ተሞልቷል!' };
  }

  // Web browser fallback
  if ('Notification' in window) {
    const res = await Notification.requestPermission();
    if (res !== 'granted') {
      return { ok: false, message: 'ብራውዘርዎ ማስታወቂያ እንዲልክ ፈቃድ ይስጡ።' };
    }
    new Notification('ውሉደ ያሬድ ዘ-ጃቴ', {
      body: 'የእሁድ 7:30 እና 8:00 ማስታወሻ በርቷል! (Android APK ላይ ቀጥታ ይደውላል)',
    });
  }

  localStorage.setItem(STORAGE_KEY, 'true');
  return { ok: true, message: 'የእሁድ ማስታወሻ በርቷል!' };
}

export async function disableSundayAlarms() {
  if (typeof window === 'undefined') return;
  const capLN = window?.Capacitor?.Plugins?.LocalNotifications;
  if (capLN) {
    await capLN.cancel({ notifications: [{ id: 801 }, { id: 802 }] });
  }
  localStorage.setItem(STORAGE_KEY, 'false');
}
