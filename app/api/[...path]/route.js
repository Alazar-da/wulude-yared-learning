// One entry point for the whole API, used by both the website and the phone app.
//   POST /api/db                    table queries (see lib/server/db.js)
//   POST /api/rpc/<name>            server functions (lib/server/rpc.js)
//   POST /api/storage/upload-url    signed upload link (lib/server/storage.js)
//   POST /api/storage/download-url  signed download link
//   POST /api/storage/remove
//   POST /api/auth/admin-login      the admin's username + password from .env
//   GET  /api/auth/user             who is signed in (and a fresh session)
//   Without a session the API is read-only public content, for the member app.
import { NextResponse } from 'next/server';
import { userFromRequest } from '../../../lib/server/auth';
import { buildContext } from '../../../lib/server/policies';
import { runQuery } from '../../../lib/server/db';
import { runRpc } from '../../../lib/server/rpc';
import { signUpload, signDownload, removeFiles } from '../../../lib/server/storage';
import { adminSignIn } from '../../../lib/server/adminAuth';
import { publicUser, issueSession } from '../../../lib/server/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CORS = {
  'Access-Control-Allow-Origin': '*', // the API uses bearer tokens, never cookies
  'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
};

const json = (body, status = 200) => NextResponse.json(body, { status, headers: CORS });

function fail(e) {
  const status = e?.status || 500;
  if (status >= 500) console.error(e);
  // Prisma errors: keep the message short and safe
  let message = e?.message || 'Server error';
  let code = e?.code;
  if (e?.name?.startsWith('PrismaClient')) {
    if (e.code === 'P2002') message = 'duplicate key value violates unique constraint';
    else if (e.code === 'P2003') message = 'violates foreign key constraint';
    else if (/check constraint/i.test(e.message)) message = 'violates check constraint';
    else message = 'Database error';
    code = e.code === 'P2002' ? '23505' : e.code === 'P2003' ? '23503' : e.code;
    return json({ error: { message, code } }, e.code === 'P2002' ? 409 : 400);
  }
  return json({ error: { message, code } }, status);
}

async function handle(req, { params }) {
  const { path = [] } = await params;
  const route = path.join('/');
  const body = req.method === 'POST' || req.method === 'PUT' ? await req.json().catch(() => ({})) : {};

  try {
    // ---------- sign-in (no session needed) ----------
    // Only the admin signs in, with the username and password from .env.
    // Sign-up, email login, password reset and Google sign-in are switched off.
    if (route === 'auth/admin-login' && req.method === 'POST') {
      const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
      return json(await adminSignIn(body, ip));
    }
    if (['auth/signup', 'auth/login', 'auth/recover', 'auth/google', 'auth/google/callback'].includes(route))
      return json({ error: { message: 'Sign-up and member sign-in are turned off. Only the admin signs in.', code: 'disabled' } }, 410);
    if (route === 'health') return json({ ok: true });

    const user = await userFromRequest(req);
    if (route === 'auth/user' && req.method === 'GET') {
      if (!user) return json({ error: { message: 'Auth session missing!', code: 'session_not_found' } }, 401);
      return json({ user: publicUser(user), session: await issueSession(user) });
    }
    if (route === 'auth/user' && req.method === 'PUT')
      return json({ error: { message: 'The admin password is set in .env (ADMIN_PASSWORD).', code: 'disabled' } }, 410);

    const ctx = await buildContext(user);
    if (route === 'db' && req.method === 'POST') return json(await runQuery(ctx, body));
    if (path[0] === 'rpc' && path.length === 2 && req.method === 'POST') return json({ data: await runRpc(ctx, path[1], body) });
    if (route === 'storage/upload-url') return json({ data: await signUpload(ctx, body) });
    if (route === 'storage/download-url') return json({ data: await signDownload(ctx, body) });
    if (route === 'storage/remove') return json({ data: await removeFiles(ctx, body) });

    return json({ error: { message: 'Not found' } }, 404);
  } catch (e) {
    return fail(e);
  }
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}
