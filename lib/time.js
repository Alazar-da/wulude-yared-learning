export const pad = (n) => String(n).padStart(2, '0');

// 'YYYY-MM-DD' (በመሣሪያው የሰዓት ሰቅ)
export function dateKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// ቀጣይ እሁድ (ዛሬ እሁድ ከሆነ ዛሬን ይመልሳል)
export function nextSunday(from = new Date()) {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
  return d;
}

// 'HH:MM[:SS]' (24 ሰዓት) -> '8:00 (14:00)'  (የኢትዮጵያ ሰዓት = 24ሰዓት + 6)
export function ethTime(t) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  const eh = ((h + 6) % 12) || 12;
  return `${eh}:${pad(m)} (${pad(h)}:${pad(m)})`;
}

export const trimTime = (t) => (t ? t.slice(0, 5) : '');
