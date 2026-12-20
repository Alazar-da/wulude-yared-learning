// Members sign in with Google (Gmail). The server runs the OAuth code flow and sends the
// browser back to the website or the phone app with #access_token=... . New users then
// fill in the membership form and wait for an admin to approve them.
import { prisma } from './prisma';
import { issueSession, normalizeEmail, signTempToken, verifyTempToken } from './auth';
import { ApiError } from './errors';

// ---- links back into the app ----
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
