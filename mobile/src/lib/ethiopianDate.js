export const ETHIOPIAN_MONTHS = [
  'መስከረም',
  'ጥቅምት',
  'ኅዳር',
  'ታኅሣሥ',
  'ጥር',
  'የካቲት',
  'መጋቢት',
  'ሚያዝያ',
  'ግንቦት',
  'ሰኔ',
  'ሐምሌ',
  'ነሐሴ',
  'ጳጉሜን',
];

const WEEKDAYS_AM = [
  'እሑድ',
  'ሰኞ',
  'ማክሰኞ',
  'ረቡዕ',
  'ሐሙስ',
  'ዓርብ',
  'ቅዳሜ',
];

function parseDateParts(dateInput) {
  if (!dateInput) {
    const now = new Date();
    return {
      y: now.getFullYear(),
      m: now.getMonth() + 1,
      d: now.getDate(),
      weekday: now.getDay(),
    };
  }
  if (typeof dateInput === 'string') {
    const clean = dateInput.slice(0, 10);
    const [y, m, d] = clean.split('-').map(Number);
    if (y && m && d) {
      const dt = new Date(y, m - 1, d);
      return { y, m, d, weekday: dt.getDay() };
    }
  }
  const dt = new Date(dateInput);
  return {
    y: dt.getFullYear(),
    m: dt.getMonth() + 1,
    d: dt.getDate(),
    weekday: dt.getDay(),
  };
}

export function toEthiopianDate(dateInput) {
  const { y, m, d, weekday } = parseDateParts(dateInput);
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  const jdn =
    d +
    Math.floor((153 * mm + 2) / 5) +
    365 * yy +
    Math.floor(yy / 4) -
    Math.floor(yy / 100) +
    Math.floor(yy / 400) -
    32045;

  const r = (jdn - 1723856) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const year =
    4 * Math.floor((jdn - 1723856) / 1461) +
    Math.floor(r / 365) -
    Math.floor(r / 1460);
  const month = Math.floor(n / 30) + 1;
  const day = (n % 30) + 1;

  return {
    year,
    month,
    day,
    monthName: ETHIOPIAN_MONTHS[month - 1] || '',
    weekdayName: WEEKDAYS_AM[weekday] || '',
  };
}

export function formatEthiopianDate(dateInput, includeWeekday = true) {
  if (!dateInput) return '';
  const eth = toEthiopianDate(dateInput);
  const base = `${eth.monthName} ${eth.day} ቀን ${eth.year} ዓ.ም.`;
  return includeWeekday && eth.weekdayName ? `${eth.weekdayName}፣ ${base}` : base;
}

export function ethiopianToGregorian(ethYear, ethMonth, ethDay) {
  const ey = Number(ethYear);
  const em = Number(ethMonth);
  const ed = Number(ethDay);
  if (!ey || !em || !ed) return null;

  const jdn =
    1723856 +
    365 +
    365 * (ey - 1) +
    Math.floor(ey / 4) +
    30 * (em - 1) +
    ed -
    1;

  const l = jdn + 68569;
  const n = Math.floor((4 * l) / 146097);
  const l2 = l - Math.floor((146097 * n + 3) / 4);
  const i = Math.floor((4000 * (l2 + 1)) / 1461001);
  const l3 = l2 - Math.floor((1461 * i) / 4) + 31;
  const j = Math.floor((80 * l3) / 2447);
  const d = l3 - Math.floor((2447 * j) / 80);
  const l4 = Math.floor(j / 11);
  const m = j + 2 - 12 * l4;
  const y = 100 * (n - 49) + i + l4;

  const pad = (v) => String(v).padStart(2, '0');
  return {
    year: y,
    month: m,
    day: d,
    iso: `${y}-${pad(m)}-${pad(d)}`,
  };
}

export function calculateAgeFromGregorian(isoDate) {
  if (!isoDate) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return null;
  const today = new Date();
  let age = today.getFullYear() - y;
  const monthDiff = today.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < d)) {
    age--;
  }
  return age >= 0 ? age : 0;
}

export function formatEthiopianTime(timeStr) {
  if (!timeStr) return '';
  const parts = String(timeStr).split(':').map(Number);
  const hour24 = parts[0];
  const min = parts[1] ?? 0;
  if (Number.isNaN(hour24)) return String(timeStr).slice(0, 5);

  let period = 'ከጠዋቱ';
  if (hour24 >= 0 && hour24 < 6) period = 'ከሌሊቱ';
  else if (hour24 >= 6 && hour24 < 12) period = 'ከጠዋቱ';
  else if (hour24 >= 12 && hour24 < 18) period = 'ከቀኑ';
  else period = 'ከምሽቱ';

  const ethHour = (hour24 + 6) % 12 || 12;
  return `${ethHour}:${String(min).padStart(2, '0')} ${period}`;
}

export function getNextSundayIso() {
  const now = new Date();
  const diff = (7 - now.getDay()) % 7;
  const sun = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
  const pad = (v) => String(v).padStart(2, '0');
  return `${sun.getFullYear()}-${pad(sun.getMonth() + 1)}-${pad(sun.getDate())}`;
}
