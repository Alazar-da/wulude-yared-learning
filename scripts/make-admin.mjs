// Makes an existing account the main admin (the first admin has to be made this way).
// 1. Sign up in the app or on the website with your email and a password.
// 2. Run:  node --env-file=.env scripts/make-admin.mjs you@example.com "ሙሉ ስም"
//    (the name is only used if you have not filled in the membership form yet)
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const [email, name] = process.argv.slice(2);
if (!email) {
  console.error('Usage: node --env-file=.env scripts/make-admin.mjs <email> ["full name"]');
  process.exit(1);
}
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

try {
  const user = await prisma.users.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user) throw new Error(`No account with the email ${email}. Sign up first.`);
  const member = await prisma.members.findUnique({ where: { id: user.id } });
  if (member) {
    await prisma.members.update({ where: { id: user.id }, data: { role: 'main_admin', status: 'approved' } });
  } else {
    await prisma.members.create({
      data: {
        id: user.id,
        email: user.email,
        full_name: name || user.email.split('@')[0],
        phone: '-',
        parish: 'የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል',
        role: 'main_admin',
        status: 'approved',
        data_consent_at: new Date(),
      },
    });
  }
  console.log(`${user.email} is now the main admin.`);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
