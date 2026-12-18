// One entry point for the whole API, used by both the website and the phone app.
//   POST /api/db                    table queries (see lib/server/db.js)
//   POST /api/rpc/<name>            server functions (lib/server/rpc.js)
//   POST /api/storage/upload-url    signed upload link (lib/server/storage.js)
//   POST /api/storage/download-url  signed download link
//   POST /api/storage/remove
//   POST /api/auth/signup | login | recover ;  GET|PUT /api/auth/user
//   GET  /api/auth/google  ->  Google  ->  /api/auth/google/callback
import { NextResponse } from 'next/server';
import { userFromRequest } from '../../../lib/server/auth';
import { buildContext } from '../../../lib/server/policies';
import { runQuery } from '../../../lib/server/db';
import { runRpc } from '../../../lib/server/rpc';
import { signUpload, signDownload, removeFiles } from '../../../lib/server/storage';
import { signIn, signUp, updateUser, recover, googleStart, googleCallback } from '../../../lib/server/authRoutes';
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
  const url = new URL(req.url);
  const body = req.method === 'POST' || req.method === 'PUT' ? await req.json().catch(() => ({})) : {};

  try {
    // ---------- sign-in (no session needed) ----------
    if (route === 'auth/signup' && req.method === 'POST') return json(await signUp(body));
    if (route === 'auth/login' && req.method === 'POST') return json(await signIn(body));
    if (route === 'auth/recover' && req.method === 'POST') return json(await recover(body, url.origin));
    if (route === 'auth/google' && req.method === 'GET') return NextResponse.redirect(await googleStart(url));
    if (route === 'auth/google/callback' && req.method === 'GET') return NextResponse.redirect(await googleCallback(url));
    if (route === 'health') return json({ ok: true });

    const user = await userFromRequest(req);
    if (route === 'auth/user' && req.method === 'GET') {
      if (!user) return json({ error: { message: 'Auth session missing!', code: 'session_not_found' } }, 401);
      return json({ user: publicUser(user), session: await issueSession(user) });
    }
    if (route === 'auth/user' && req.method === 'PUT') return json(await updateUser(user, body));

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
