import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { prisma } from './prisma';
import { ApiError } from './errors';

const SESSION_DAYS = 60;

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new ApiError('AUTH_SECRET is not set (needs 32+ characters)', 500);
  return new TextEncoder().encode(s);
}

export const normalizeEmail = (e) => String(e || '').trim().toLowerCase();

export async function hashPassword(pw) {
  return bcrypt.hash(pw, 10);
}

export async function checkPassword(pw, hash) {
  if (!hash) return false;
  // Supabase stored bcrypt hashes as $2a$..., which bcryptjs reads as well.
  return bcrypt.compare(pw, hash);
}

export function validatePassword(pw) {
  if (typeof pw !== 'string' || pw.length < 6) throw new ApiError('Password should be at least 6 characters.', 422, 'weak_password');
  if (pw.length > 200) throw new ApiError('Password is too long.', 422, 'weak_password');
}

// kind: 'session' (normal sign-in) or 'recovery' (password-reset link, 1 hour)
export async function issueSession(user, kind = 'session') {
  const days = kind === 'recovery' ? 1 / 24 : SESSION_DAYS;
  const expiresIn = Math.round(days * 86400);
  const access_token = await new SignJWT({ email: user.email, ver: user.token_version, kind })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + expiresIn)
    .sign(secret());
  return {
    access_token,
    token_type: 'bearer',
    expires_in: expiresIn,
    expires_at: Math.floor(Date.now() / 1000) + expiresIn,
    user: publicUser(user),
  };
}

export function publicUser(u) {
  return {
    id: u.id,
    email: u.email,
    created_at: u.created_at,
    last_sign_in_at: u.last_sign_in_at,
    app_metadata: { provider: u.google_sub && !u.password_hash ? 'google' : 'email' },
    user_metadata: {},
  };
}

// Returns the signed-in user (or null) from "Authorization: Bearer <token>".
export async function userFromRequest(req) {
  const h = req.headers.get('authorization') || '';
  const m = h.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  try {
    const { payload } = await jwtVerify(m[1], secret(), { algorithms: ['HS256'] });
    const user = await prisma.users.findUnique({ where: { id: payload.sub } });
    if (!user || user.token_version !== payload.ver) return null;
    return user;
  } catch {
    return null;
  }
}

export async function signTempToken(claims, seconds) {
  return new SignJWT(claims)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + seconds)
    .sign(secret());
}

export async function verifyTempToken(token) {
  const { payload } = await jwtVerify(token, secret(), { algorithms: ['HS256'] });
  return payload;
}
