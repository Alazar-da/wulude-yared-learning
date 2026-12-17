import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { ETHIOPIAN_MONTHS, ethiopianToGregorian, formatEthiopianTime, toEthiopianDate } from '../lib/ethiopianDate';
import { C } from '../lib/theme';
import { Label, Select } from './ui';

const HOURS = Array.from({ length: 24 }, (_, h) => ({ value: h, label: `${formatEthiopianTime(`${h}:00`)} (${String(h).padStart(2, '0')}:00)` }));
const MINUTES = [0, 10, 15, 20, 30, 40, 45, 50].map((m) => ({ value: m, label: String(m).padStart(2, '0') }));

// value: { y, m, d, hour, minute } በኢትዮጵያ አቆጣጠር
export function ethPartsFromDate(date) {
  const dt = date ? new Date(date) : new Date();
  const e = toEthiopianDate(dt);
  return { y: e.year, m: e.month, d: e.day, hour: dt.getHours(), minute: Math.round(dt.getMinutes() / 5) * 5 % 60 };
}

export function partsToIso(p) {
  const g = ethiopianToGregorian(p.y, p.m, p.d);
  if (!g) return null;
  return new Date(g.year, g.month - 1, g.day, p.hour, p.minute, 0).toISOString();
}

export default function EthDateTime({ label, value, onChange, timeOnly = false }) {
  const years = useMemo(() => {
    const y = toEthiopianDate().year;
    return [y - 1, y, y + 1].map((v) => ({ value: v, label: `${v} ዓ.ም.` }));
  }, []);
  const set = (k) => (v) => onChange({ ...value, [k]: Number(v) });
  const minutes = MINUTES.some((m) => m.value === value.minute)
    ? MINUTES
    : [...MINUTES, { value: value.minute, label: String(value.minute).padStart(2, '0') }];

  return (
    <View style={{ gap: 6 }}>
      {!!label && <Label>{label}</Label>}
      {!timeOnly && (
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <Select style={{ flex: 1 }} value={value.d} onChange={set('d')} options={Array.from({ length: value.m === 13 ? 6 : 30 }, (_, i) => i + 1)} />
          <Select style={{ flex: 1.4 }} value={value.m} onChange={set('m')} options={ETHIOPIAN_MONTHS.map((m, i) => ({ value: i + 1, label: m }))} />
          <Select style={{ flex: 1.2 }} value={value.y} onChange={set('y')} options={years} />
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        <Select style={{ flex: 2 }} value={value.hour} onChange={set('hour')} options={HOURS} />
        <Text style={{ color: C.slate500 }}>:</Text>
        <Select style={{ flex: 1 }} value={value.minute} onChange={set('minute')} options={minutes} />
      </View>
    </View>
  );
}
