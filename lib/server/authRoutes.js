// Sign-in endpoints: email + password, password reset by email, and Google.
import { prisma } from './prisma';
import { ApiError } from './errors';
import {
  checkPassword, hashPassword, issueSession, normalizeEmail, publicUser,
  signTempToken, validatePassword, verifyTempToken,
} from './auth';

const badLogin = () => new ApiError('Invalid login credentials', 400, 'invalid_credentials');

export async function signUp({ email, password }) {
  const e = normalizeEmail(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new ApiError('Unable to validate email address: invalid format', 400, 'email_address_invalid');
  validatePassword(password);
  const exists = await prisma.users.findUnique({ where: { email: e } });
  if (exists) throw new ApiError('User already registered', 422, 'user_already_exists');
  const user = await prisma.users.create({
    data: { email: e, password_hash: await hashPassword(password), last_sign_in_at: new Date() },
  });
  return { user: publicUser(user), session: await issueSession(user) };
}

export async function signIn({ email, password }) {
  const user = await prisma.users.findUnique({ where: { email: normalizeEmail(email) } });
  if (!user || !(await checkPassword(String(password || ''), user.password_hash))) throw badLogin();
  const u = await prisma.users.update({ where: { id: user.id }, data: { last_sign_in_at: new Date() } });
  return { user: publicUser(u), session: await issueSession(u) };
}

export async function updateUser(user, { password, email }) {
  if (!user) throw new ApiError('Auth session missing!', 401, 'session_not_found');
  const data = {};
  if (password !== undefined) {
    validatePassword(password);
    data.password_hash = await hashPassword(password);
    data.token_version = { increment: 1 }; // signs out other phones
  }
  if (email !== undefined) throw new ApiError('Changing the email is not supported yet', 400);
  const u = await prisma.users.update({ where: { id: user.id }, data });
  return { user: publicUser(u), session: await issueSession(u) };
}

// ---- links back into the app (reset email, Google) ----
// Only the website itself and the phone app's own scheme may receive a sign-in token.
export function safeRedirect(target, origin) {
  const allowed = [origin, process.env.SITE_URL, ...(process.env.AUTH_REDIRECTS || 'wuludeyared://').split(',')]
    .map((s) => (s || '').trim())
    .filter(Boolean);
  const t = String(target || '');
  if (t && allowed.some((a) => t === a || t.startsWith(a.endsWith('/') ? a : a + '/') || (a.endsWith('://') && t.startsWith(a))))
    return t;
  // Expo Go during development uses exp://<computer-ip>:8081/--/...
  if (process.env.NODE_ENV !== 'production' && /^exp:\/\//.test(t)) return t;
  return `${process.env.SITE_URL || origin}/`;
}

const withHash = (url, params) => `${url.split('#')[0]}#${new URLSearchParams(params).toString()}`;

export async function recover({ email, redirectTo }, origin) {
  const user = await prisma.users.findUnique({ where: { email: normalizeEmail(email) } });
  // Same answer whether or not the address exists, so nobody can test for accounts.
  if (!user) return {};
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new ApiError('Password-reset email is not set up yet (RESEND_API_KEY). Ask an admin to reset it.', 501);
  const session = await issueSession(user, 'recovery');
  const link = withHash(safeRedirect(redirectTo || `${origin}/reset-password`, origin), {
    access_token: session.access_token,
    expires_in: session.expires_in,
    token_type: 'bearer',
    type: 'recovery',
  });
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.MAIL_FROM || 'Wulude Yared <onboarding@resend.dev>',
      to: [user.email],
      subject: 'የይለፍ ቃል መቀየሪያ — Wulude Yared',
      html: `<p>ሰላም፣</p><p>የይለፍ ቃልዎን ለመቀየር ከታች ያለውን ሊንክ ይጫኑ (ለ1 ሰዓት ይሠራል)።</p><p><a href="${link}">የይለፍ ቃል ቀይር</a></p><p>ይህን ካልጠየቁ ይህን መልዕክት ይተዉት።</p>`,
    }),
  });
  if (!res.ok) throw new ApiError('Could not send the email. Try again later.', 502);
  return {};
}

// ---- Google sign-in (OAuth code flow, done by this server) ----
export async function googleStart(url) {
  const id = process.env.GOOGLE_CLIENT_ID;
  if (!id) throw new ApiError('Google sign-in is not set up (GOOGLE_CLIENT_ID)', 501);
  const redirectTo = safeRedirect(url.searchParams.get('redirect_to'), url.origin);
  const state = await signTempToken({ redirectTo }, 600);
  const params = new URLSearchParams({
    client_id: id,
    redirect_uri: `${url.origin}/api/auth/google/callback`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export async function googleCallback(url) {
  let redirectTo = `${process.env.SITE_URL || url.origin}/login`;
  try {
    const st = await verifyTempToken(url.searchParams.get('state') || '');
    redirectTo = st.redirectTo;
    const code = url.searchParams.get('code');
    if (!code) throw new Error(url.searchParams.get('error') || 'no code');
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: `${url.origin}/api/auth/google/callback`,
        grant_type: 'authorization_code',
      }),
    });
    const tok = await tokenRes.json();
    if (!tok.access_token) throw new Error(tok.error_description || 'token exchange failed');
    const info = await (
      await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${tok.access_token}` },
      })
    ).json();
    if (!info.sub || !info.email || info.email_verified === false) throw new Error('Google account has no verified email');
    const email = normalizeEmail(info.email);
    let user = await prisma.users.findUnique({ where: { google_sub: info.sub } });
    if (!user) {
      const byEmail = await prisma.users.findUnique({ where: { email } });
      user = byEmail
        ? await prisma.users.update({ where: { id: byEmail.id }, data: { google_sub: info.sub } })
        : await prisma.users.create({ data: { email, google_sub: info.sub } });
    }
    user = await prisma.users.update({ where: { id: user.id }, data: { last_sign_in_at: new Date() } });
    const s = await issueSession(user);
    return withHash(redirectTo, {
      access_token: s.access_token,
      expires_in: s.expires_in,
      token_type: 'bearer',
      type: 'google',
    });
  } catch (e) {
    return withHash(redirectTo, { error: 'google_failed', error_description: String(e?.message || e) });
  }
}
