// LOCAL TESTING ONLY. Fills an empty local database with test accounts and sample data.
// Refuses to run unless DATABASE_URL points at this computer.
//   node --env-file=.env.local scripts/seed-local.mjs          (empty database)
//   node --env-file=.env.local scripts/seed-local.mjs --reset  (wipe local data first)
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';

const url = process.env.DATABASE_URL || '';
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(url)) {
  console.error('Refusing: DATABASE_URL is not a local database.');
  process.exit(1);
}
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

// Test accounts, all with the password WyLocalTest-2026
const PEOPLE = [
  ['00000000-0000-0000-0000-0000000000a1', 'main@test.local', 'ዋና አስተዳዳሪ', 'main_admin', 'approved', true],
  ['00000000-0000-0000-0000-0000000000a2', 'admin@test.local', 'አስተዳዳሪ ሙከራ', 'admin', 'approved', false],
  ['00000000-0000-0000-0000-0000000000a3', 'teacher@test.local', 'መምህር ሙከራ', 'teacher', 'approved', true],
  ['00000000-0000-0000-0000-0000000000a4', 'member@test.local', 'አባል ሙከራ', 'member', 'approved', false],
  ['00000000-0000-0000-0000-0000000000a5', 'pending@test.local', 'አዲስ ተመዝጋቢ', 'member', 'pending', false],
];
const ADMIN = PEOPLE[1][0];
const TEACHER = PEOPLE[2][0];

if (process.argv.includes('--reset')) {
  const tables = await prisma.$queryRaw`select tablename from pg_tables where schemaname = 'public' and tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(`truncate ${tables.map((t) => `"${t.tablename}"`).join(', ')} restart identity cascade`);
}

const hash = await bcrypt.hash('WyLocalTest-2026', 10);
for (const [id, email, name, role, status, ordained] of PEOPLE) {
  await prisma.users.create({ data: { id, email, password_hash: hash } });
  await prisma.members.create({
    data: {
      id, email, full_name: name, christian_name: 'ወልደ ሚካኤል', parish: 'የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል',
      phone: '0911000000', birth_year: 1995, age: 31, data_consent_at: new Date(), status, role,
      is_ordained: ordained, status_type: 'student', telegram: '@test',
    },
  });
}
await prisma.members.create({
  data: {
    full_name: 'ያለ አካውንት የተመዘገበ', parish: 'የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል', phone: '0911222333',
    birth_year: 2000, data_consent_at: new Date(), status: 'approved', role: 'member', added_by: ADMIN,
  },
});
await prisma.announcements.create({
  data: { title: 'የእሑድ ትምህርት ሰዓት ተቀይሯል', body: 'በዚህ እሑድ ትምህርቱ 9:00 ሰዓት ይጀምራል።', priority: 'important', pinned: true, created_by: ADMIN },
});
await prisma.zema.create({
  data: { title: 'ሃሌ ሉያ ለአብ', category: 'wereb', mode: 'geez', season: 'ዘመነ ልደት', lyrics: 'ሃሌ ሉያ ሃሌ ሉያ ሃሌ ሉያ\nለአብ ስብሐት ለወልድ ስብሐት', created_by: TEACHER },
});
const now = Date.now();
const g = await prisma.gatherings.create({
  data: {
    title: 'የእሑድ ትምህርት', kind: 'sunday_class', location: 'ቤተ ክርስቲያን አዳራሽ',
    starts_at: new Date(now - 20 * 60e3), ends_at: new Date(now + 2 * 3600e3), self_checkin: true, created_by: ADMIN,
  },
});
await prisma.gathering_codes.create({ data: { gathering_id: g.id, code: 'YARED' } });
const quiz = await prisma.quizzes.create({ data: { title: 'የሙከራ ፈተና', created_by: TEACHER } });
await prisma.quiz_questions.create({
  data: { quiz_id: quiz.id, question_type: 'mcq', question: 'ቅዱስ ያሬድ ስንት የዜማ ስልቶችን አዘጋጀ?', options: ['2', '3', '4'], correct_index: 1, explanation: 'ግዕዝ፣ ዕዝል እና አራራይ' },
});
console.log('Local test data created.');
await prisma.$disconnect();
