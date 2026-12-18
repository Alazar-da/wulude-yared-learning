export const WORK_FIELDS = [
  'ጤና / ሕክምና',
  'ምህንድስና / ቴክኖሎጂ (IT)',
  'ንግድ / ቢዝነስ / አካውንቲንግ',
  'ትምህርት / መምህርነት',
  'ኪነ-ጥበብ / ሚዲያ / ዲዛይን',
  'ሕግ / አስተዳደር',
  'ግብርና / እደ-ጥበብ',
  'ሌላ (በጽሑፍ ይግለጹ)',
];

export const TALENTS = [
  'ዝማሬ / መዝሙር',
  'ቅኔ / ድርሰት / ሥነ-ጽሑፍ',
  'ስብከት / ትምህርተ ሃይማኖት',
  'አስተዳደር / ማስተባበር',
  'ሚዲያ / ቪዲዮ / ፎቶ',
  'ሙዚቃ / የዜማ መሣሪያ',
  'ሌላ (በጽሑፍ ይግለጹ)',
];
export const OTHER = 'ሌላ (በጽሑፍ ይግለጹ)';

export const ABINET_OPTIONS = ['ገና አልጀመርኩም', 'ንባብ ቤት', 'ዜማ ቤት', 'ቅኔ ቤት', 'ትርጓሜ (መጻሕፍት) ቤት'];

// ማዕረግ (title) — ከስሙ በፊት ይታያል
export const TITLES = [
  { value: '', label: '— ማዕረግ የለም —' },
  { value: 'ዲ/ን', label: 'ዲ/ን (ዲያቆን)' },
  { value: 'ቀ/ስ', label: 'ቀ/ስ (ቀሲስ)' },
  { value: 'መ/ር', label: 'መ/ር (መምህር)' },
  { value: 'other', label: 'ሌላ (ይጻፉ)…' },
];
export const ORDAINED_TITLES = ['ዲ/ን', 'ቀ/ስ'];

// "ዲ/ን አበበ ከበደ"
export const displayName = (m) => [m?.title, m?.full_name].filter(Boolean).join(' ');
