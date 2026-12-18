// The only way to sign in: the admin's username and password from .env
// (ADMIN_USERNAME, ADMIN_PASSWORD, optional ADMIN_NAME). There is no sign-up and no Google.
// Members use the member app without signing in.
import { createHash, timingSafeEqual } from 'node:crypto';
import { prisma } from './prisma';
import { ApiError } from './errors';
import { checkPassword, hashPassword, issueSession, publicUser } from './auth';

export const ADMIN_EMAIL = 'admin@wulude-yared.local';
const PARISH = 'የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል';

const digest = (s) => createHash('sha256').update(String(s ?? ''), 'utf8').digest();
const same = (a, b) => timingSafeEqual(digest(a), digest(b));

// at most 5 wrong tries per address in 15 minutes
const tries = new Map();
function tooMany(ip) {
  const now = Date.now();
  const t = (tries.get(ip) || []).filter((x) => now - x < 15 * 60000);
  tries.set(ip, t);
  return t.length >= 5;
}

export async function adminSignIn({ username, password }, ip = 'unknown') {
  const U = process.env.ADMIN_USERNAME;
  const P = process.env.ADMIN_PASSWORD;
  if (!U || !P) throw new ApiError('ADMIN_USERNAME እና ADMIN_PASSWORD በ .env ውስጥ አልተሞሉም።', 503, 'admin_not_configured');
  if (tooMany(ip)) throw new ApiError('ብዙ ጊዜ ተሳስተዋል። ከ15 ደቂቃ በኋላ ይሞክሩ።', 429, 'too_many_attempts');
  const ok = same(String(username || '').trim(), U.trim()) & same(password, P);
  if (!ok) {
    tries.get(ip).push(Date.now());
    throw new ApiError('የተጠቃሚ ስም ወይም የይለፍ ቃል ትክክል አይደለም።', 400, 'invalid_credentials');
  }
  tries.delete(ip);

  let user = await prisma.users.findUnique({ where: { email: ADMIN_EMAIL } });
  if (!user) {
    user = await prisma.users.create({ data: { email: ADMIN_EMAIL, password_hash: await hashPassword(P) } });
  } else if (!(await checkPassword(P, user.password_hash))) {
    // the password in .env changed: sign out every device that used the old one
    user = await prisma.users.update({
      where: { id: user.id },
      data: { password_hash: await hashPassword(P), token_version: { increment: 1 } },
    });
  }
  user = await prisma.users.update({ where: { id: user.id }, data: { last_sign_in_at: new Date() } });

  const name = process.env.ADMIN_NAME || 'አስተዳዳሪ';
  await prisma.members.upsert({
    where: { id: user.id },
    create: { id: user.id, full_name: name, phone: '-', parish: PARISH, role: 'main_admin', status: 'approved', data_consent_at: new Date() },
    update: { role: 'main_admin', status: 'approved', ...(process.env.ADMIN_NAME ? { full_name: name } : {}) },
  });
  return { user: publicUser(user), session: await issueSession(user) };
}
