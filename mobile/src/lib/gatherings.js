import { formatEthiopianDate, formatEthiopianTime } from './ethiopianDate';
import { C } from './theme';

export const GATHERING_KINDS = [
  { value: 'sunday_class', label: 'የእሑድ ትምህርት', icon: '📖' },
  { value: 'zema_practice', label: 'የዜማ ልምምድ', icon: '🎼' },
  { value: 'meeting', label: 'ስብሰባ', icon: '🤝' },
  { value: 'service', label: 'አገልግሎት', icon: '⛪' },
  { value: 'event', label: 'ልዩ መርሐ ግብር', icon: '🎉' },
  { value: 'other', label: 'ሌላ', icon: '📌' },
];
export const kindOf = (v) => GATHERING_KINDS.find((k) => k.value === v) || GATHERING_KINDS[5];

export const ATTENDANCE = {
  present: { label: 'ተገኝቷል', short: '✅', bg: C.greenBg, fg: C.greenText, border: '#10b981' },
  late: { label: 'ዘግይቷል', short: '⏰', bg: C.amberBg, fg: C.amberText, border: C.amberBorder },
  excused: { label: 'በፈቃድ', short: '📝', bg: '#eff6ff', fg: '#1d4ed8', border: '#93c5fd' },
  absent: { label: 'ቀርቷል', short: '❌', bg: C.redBg, fg: C.redText, border: '#f87171' },
};
export const ATTENDANCE_ORDER = ['present', 'late', 'excused', 'absent'];

// ሰዓቱ በኢትዮጵያ አቆጣጠር (ለምሳሌ "8:00 ከቀኑ")
export function timeOf(iso) {
  const d = new Date(iso);
  return formatEthiopianTime(`${d.getHours()}:${d.getMinutes()}`);
}

export function whenText(g) {
  const end = g.ends_at ? ` – ${timeOf(g.ends_at)}` : '';
  return `${formatEthiopianDate(g.starts_at, true)} • ${timeOf(g.starts_at)}${end}`;
}

export function isUpcoming(g) {
  const end = g.ends_at ? new Date(g.ends_at) : new Date(new Date(g.starts_at).getTime() + 6 * 3600000);
  return end.getTime() >= Date.now();
}

// ራስ-ምዝገባ አሁን ክፍት ነው? (ከመጀመሩ 1 ሰዓት በፊት እስከ መጨረሻው — ሰርቨሩም ይፈትሻል)
export function checkinOpen(g) {
  if (!g?.self_checkin) return false;
  const start = new Date(g.starts_at).getTime();
  const end = g.ends_at ? new Date(g.ends_at).getTime() : start + 6 * 3600000;
  return Date.now() >= start - 3600000 && Date.now() <= end;
}

export function rate(r) {
  const total = (r.present || 0) + (r.late || 0) + (r.absent || 0) + (r.excused || 0);
  if (!total) return null;
  return Math.round((((r.present || 0) + (r.late || 0)) / total) * 100);
}

export const CHECKIN_ERRORS = {
  NOT_ALLOWED: 'አባልነትዎ ገና አልጸደቀም።',
  NOT_FOUND: 'ስብሰባው አልተገኘም።',
  CHECKIN_CLOSED: 'ለዚህ ስብሰባ ራስ-ምዝገባ አልተከፈተም፤ አስተዳዳሪው ይመዘግብዎታል።',
  BAD_CODE: 'ኮዱ ትክክል አይደለም። በስብሰባው ቦታ የተሰጠውን ኮድ ያስገቡ።',
  OUTSIDE_TIME: 'ራስ-ምዝገባ የሚቻለው ከስብሰባው 1 ሰዓት በፊት እስከ መጨረሻው ብቻ ነው።',
};

export function checkinError(e) {
  const m = e?.message || '';
  const key = Object.keys(CHECKIN_ERRORS).find((k) => m.includes(k));
  return key ? CHECKIN_ERRORS[key] : m || 'መመዝገብ አልተቻለም።';
}
