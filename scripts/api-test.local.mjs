import { SignJWT } from 'jose';
import { createApiClient } from '../lib/apiClient.js';
// LOCAL TESTING ONLY: permission checks against the dev server + seeded local database.
//   node --env-file=.env.local scripts/seed-local.mjs --reset, npm run dev, then:
//   node --env-file=.env.local scripts/api-test.local.mjs
// Only the admin from .env can sign in now, so the seeded test accounts (teacher, member,
// pending...) get a session token signed here with the same local AUTH_SECRET.
const URL = 'http://localhost:3000';
const PW = 'WyLocalTest-2026';
let fails = 0;
const ok = (label, cond, extra = '') => { if (!cond) fails++; console.log(cond ? 'PASS' : 'FAIL', label, cond ? '' : extra); };
function memStore() { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; }
const IDS = { 'main@test.local': 'a1', 'admin@test.local': 'a2', 'teacher@test.local': 'a3', 'member@test.local': 'a4', 'pending@test.local': 'a5' };
async function login(email) {
  const id = `00000000-0000-0000-0000-0000000000${IDS[email]}`;
  const token = await new SignJWT({ email, ver: 0, kind: 'session' }).setProtectedHeader({ alg: 'HS256' }).setSubject(id)
    .setIssuedAt().setExpirationTime('1h').sign(new TextEncoder().encode(process.env.AUTH_SECRET));
  const c = createApiClient({ url: URL, storage: memStore(), detectSessionInUrl: false });
  const { error } = await c.auth.setSession({ access_token: token });
  if (error) throw new Error(email + ': ' + error.message);
  c.uid = id;
  return c;
}
const main = await login('main@test.local'), admin = await login('admin@test.local'), teacher = await login('teacher@test.local'), mem = await login('member@test.local'), pend = await login('pending@test.local');
ok('all logins work', true);

// quizzes
const qz = await mem.from('quizzes').select('id').limit(1).single();
const qs = await mem.rpc('get_quiz_questions', { p_quiz_id: String(qz.data.id) });
ok('member gets questions without answers', Array.isArray(qs.data) && qs.data.length === 1 && !('correct_index' in qs.data[0]), JSON.stringify(qs));
const sub = await mem.rpc('submit_quiz', { p_quiz_id: String(qz.data.id), p_answers: { [qs.data[0].id]: 1 } });
ok('submit_quiz grades', sub.data?.score === 1 && sub.data?.total === 1, JSON.stringify(sub));
ok('pending cannot get questions', !!(await pend.rpc('get_quiz_questions', { p_quiz_id: String(qz.data.id) })).error);

// members CRUD
const newM = await admin.from('members').insert({ full_name: 'Test Added', phone: '0900', parish: 'p', birth_year: 1999, data_consent_at: new Date().toISOString(), status: 'approved', role: 'member', added_by: admin.uid }).select('id').single();
ok('admin adds member without account', !newM.error, JSON.stringify(newM.error));
ok('admin cannot add an admin', !!(await admin.from('members').insert({ full_name: 'X', phone: '1', parish: 'p', birth_year: 1999, data_consent_at: new Date().toISOString(), status: 'approved', role: 'admin', added_by: admin.uid })).error);
ok('member cannot add members', !!(await mem.from('members').insert({ full_name: 'X', phone: '1', parish: 'p', birth_year: 1999, data_consent_at: new Date().toISOString(), status: 'approved', role: 'member', added_by: mem.uid })).error);
const ed = await admin.from('members').update({ phone: '0911', admin_note: 'note' }).eq('id', newM.data.id).select('phone');
ok('admin edits member', ed.data?.[0]?.phone === '0911', JSON.stringify(ed));
const minor = await admin.from('members').insert({ full_name: 'Kid', phone: '1', parish: 'p', birth_year: 2016, data_consent_at: new Date().toISOString(), status: 'approved', role: 'member', added_by: admin.uid });
ok('minor without guardian consent rejected', !!minor.error);
const self = await mem.from('members').update({ bio: 'hello', parish: 'x' }).eq('id', mem.uid).select('bio');
ok('member edits own profile', self.data?.[0]?.bio === 'hello', JSON.stringify(self));
const selfRole = await mem.from('members').update({ role: 'admin' }).eq('id', mem.uid);
ok('member cannot change own role', !!selfRole.error);
const selfNote = await mem.from('members').update({ admin_note: 'x' }).eq('id', mem.uid);
ok('member cannot change admin note', !!selfNote.error);
const adminEditMain = await admin.from('members').update({ phone: '1' }).eq('id', main.uid);
ok('admin cannot edit main_admin', !!adminEditMain.error);
const delMain = await admin.from('members').delete().eq('id', main.uid).select('id');
ok('admin cannot delete main_admin', (delMain.data || []).length === 0);
const del = await admin.from('members').delete().eq('id', newM.data.id).select('id');
ok('admin deletes member', del.data?.length === 1, JSON.stringify(del));
const tDel = await teacher.from('members').delete().eq('id', mem.uid).select('id');
ok('teacher cannot delete members', (tDel.data || []).length === 0);

// gatherings & attendance
const g = await mem.from('gatherings').select('*');
ok('member sees gatherings', g.data?.length >= 1, JSON.stringify(g));
const codes = await mem.from('gathering_codes').select('*');
ok('member cannot read check-in codes', (codes.data || []).length === 0);
const gid = g.data[0].id;
ok('wrong code rejected', (await mem.rpc('check_in', { p_gathering_id: gid, p_code: 'NOPE' })).error?.message?.includes('BAD_CODE'));
const ci = await mem.rpc('check_in', { p_gathering_id: gid, p_code: 'yared' });
ok('member self check-in (late after 15 min)', ci.data === 'late', JSON.stringify(ci));
ok('pending cannot check in', !!(await pend.rpc('check_in', { p_gathering_id: gid, p_code: 'YARED' })).error);
const roster = await teacher.from('members_public').select('id, full_name');
ok('teacher sees roster', roster.data?.length >= 4, JSON.stringify(roster));
const mk = await teacher.from('attendance').upsert({ gathering_id: gid, member_id: admin.uid, status: 'present', method: 'admin', marked_by: teacher.uid });
ok('teacher marks attendance', !mk.error, JSON.stringify(mk.error));
ok('member cannot mark attendance', !!(await mem.from('attendance').upsert({ gathering_id: gid, member_id: mem.uid, status: 'present', method: 'admin', marked_by: mem.uid })).error);
const myA = await mem.from('attendance').select('*');
ok('member sees only own attendance', myA.data?.length === 1, JSON.stringify(myA.data));
const rep = await admin.rpc('attendance_report', { p_from: null, p_to: null });
ok('admin attendance report', rep.data?.length === 2, JSON.stringify(rep));
ok('member gets empty report', ((await mem.rpc('attendance_report', { p_from: null, p_to: null })).data || []).length === 0);
const ng = await teacher.from('gatherings').insert({ title: 'T', kind: 'meeting', starts_at: new Date().toISOString(), created_by: teacher.uid }).select('*').single();
ok('teacher creates gathering', !ng.error, JSON.stringify(ng.error));
ok('teacher sets code', !(await teacher.from('gathering_codes').upsert({ gathering_id: ng.data.id, code: 'ABC' })).error);
ok('teacher deletes gathering', !(await teacher.from('gatherings').delete().eq('id', ng.data.id)).error);

// library, zema, storage
const pdf = new Blob(['%PDF-1.4 test'], { type: 'application/pdf' });
const up = await admin.storage.from('library').upload(`books/t_${Date.now()}.pdf`, pdf, { contentType: 'application/pdf' });
ok('admin uploads pdf to library bucket', !up.error, JSON.stringify(up.error));
const bad = await admin.storage.from('zema').upload(`audio/x_${Date.now()}.exe`, new Blob(['x']), { contentType: 'application/x-msdownload' });
ok('zema bucket rejects wrong file type', !!bad.error);
const mup = await mem.storage.from('library').upload(`books/m_${Date.now()}.pdf`, pdf, { contentType: 'application/pdf' });
ok('member cannot upload to library', !!mup.error);
const sig = await mem.storage.from('library').createSignedUrl(up.data.path, 60);
ok('member gets signed url for library file', !!sig.data?.signedUrl, JSON.stringify(sig.error));
ok('pending cannot read library file', !(await pend.storage.from('library').createSignedUrl(up.data.path, 60)).data?.signedUrl);
const li = await admin.from('library_items').insert({ title: 'Book', kind: 'book', file_path: up.data.path, mime_type: 'application/pdf', created_by: admin.uid }).select('id').single();
ok('admin adds library item', !li.error, JSON.stringify(li.error));
ok('member sees zema', ((await mem.from('zema').select('id')).data || []).length === 1);
ok('pending sees no zema', ((await pend.from('zema').select('id')).data || []).length === 0);
const img = await admin.storage.from('media').upload(`announcements/a_${Date.now()}.jpg`, new Blob(['x'], { type: 'image/jpeg' }), { contentType: 'image/jpeg' });
ok('admin uploads announcement image', !img.error, JSON.stringify(img.error));
ok('pending reads announcement image', !!(await pend.storage.from('media').createSignedUrl(img.data.path, 60)).data?.signedUrl);
ok('teacher deletes announcement image', ((await teacher.storage.from('media').remove([img.data.path])).data || []).length === 1);

// notifications, push tokens, announcements
ok('pending sees announcement', ((await pend.from('announcements').select('id')).data || []).length === 1);
const n = await admin.from('notifications').insert({ title: 'Hi', created_by: admin.uid, link: '/' });
ok('admin sends notification', !n.error, JSON.stringify(n.error));
ok('member gets notification', ((await mem.from('notifications').select('id')).data || []).length >= 1);
ok('register push token', !(await mem.rpc('register_push_token', { p_token: 'ExponentPushToken[local-test-1]', p_platform: 'android' })).error);
ok('mark all read', !(await mem.rpc('mark_all_notifications_read')).error);
const rd = await mem.from('notification_reads').upsert({ notification_id: 1, member_id: mem.uid }, { ignoreDuplicates: true });
ok('upsert read receipt (dup ok)', !rd.error, JSON.stringify(rd.error));
ok('delete own push token', !(await mem.from('push_tokens').delete().eq('token', 'ExponentPushToken[local-test-1]')).error);

// approval notification + chat + posts
const ap = await admin.from('members').update({ status: 'approved' }).eq('id', pend.uid).select('status');
ok('admin approves pending', ap.data?.[0]?.status === 'approved', JSON.stringify(ap));
ok('approved member gets approval notification', ((await pend.from('notifications').select('title').not('member_id', 'is', null)).data || []).length === 1);
ok('chat insert', !(await mem.from('chat_messages').insert({ sender_id: mem.uid, body: 'selam' })).error);
ok('staff post', !(await teacher.from('posts').insert({ author_id: teacher.uid, kind: 'text', title: 'T', audience: 'all' })).error);

// sign-in: only the admin from .env; the member app reads without an account
const anon = createApiClient({ url: URL, storage: memStore(), detectSessionInUrl: false });
for (const r of ['auth/signup', 'auth/login', 'auth/recover']) {
  const res = await fetch(`${URL}/api/${r}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'member@test.local', password: PW }) });
  ok(`${r} is turned off`, res.status === 410);
}
ok('Google sign-in is turned off', (await fetch(`${URL}/api/auth/google`, { redirect: 'manual' })).status === 410);
ok('wrong admin password rejected', !!(await anon.auth.signInAdmin({ username: process.env.ADMIN_USERNAME, password: 'nope' })).error);
ok('wrong admin username rejected', !!(await anon.auth.signInAdmin({ username: 'someone', password: process.env.ADMIN_PASSWORD })).error);
const envAdmin = createApiClient({ url: URL, storage: memStore(), detectSessionInUrl: false });
const al = await envAdmin.auth.signInAdmin({ username: process.env.ADMIN_USERNAME, password: process.env.ADMIN_PASSWORD });
ok('admin signs in with .env username and password', !!al.data?.session?.access_token, JSON.stringify(al.error));
const envMe = await envAdmin.from('members').select('role, status').eq('id', al.data.user.id).single();
ok('.env admin is main_admin', envMe.data?.role === 'main_admin' && envMe.data?.status === 'approved', JSON.stringify(envMe));
ok('.env admin sees all members', ((await envAdmin.from('members').select('id')).data || []).length >= 5);
ok('password change is turned off', !!(await envAdmin.auth.updateUser?.({ password: 'x' }))?.error || (await fetch(`${URL}/api/auth/user`, { method: 'PUT', headers: { authorization: `Bearer ${al.data.session.access_token}`, 'content-type': 'application/json' }, body: '{"password":"newsecret1"}' })).status === 410);

ok('member app sees no members', ((await anon.from('members').select('id')).data || []).length === 0);
ok('member app sees no member list', ((await anon.from('members_public').select('id')).data || []).length === 0);
ok('member app sees no attendance', ((await anon.from('attendance').select('member_id')).data || []).length === 0);
ok('member app sees no chat', ((await anon.from('chat_messages').select('id')).data || []).length === 0);
ok('member app cannot call quiz rpc', !!(await anon.rpc('get_quiz_questions', { p_quiz_id: '1' })).error);
ok('member app sees gatherings', ((await anon.from('gatherings').select('id')).data || []).length >= 1);
ok('member app sees announcements', ((await anon.from('announcements').select('id')).data || []).length >= 1);
ok('member app sees zema', ((await anon.from('zema').select('id')).data || []).length >= 1);
ok('member app sees posts', ((await anon.from('posts').select('id')).data || []).length >= 1);
ok('member app sees messages to everyone', ((await anon.from('notifications').select('id')).data || []).length >= 1);
ok('member app sees no personal messages', ((await anon.from('notifications').select('id').not('member_id', 'is', null)).data || []).length === 0);
ok('member app cannot write content', !!(await anon.from('announcements').insert({ title: 'x', body: 'x', created_by: admin.uid })).error);
ok('member app cannot mark attendance', !!(await anon.from('attendance').insert({ gathering_id: 1, member_id: mem.uid, status: 'present', method: 'admin', marked_by: admin.uid })).error);
ok('member app asks a question', !(await anon.from('questions').insert({ asker_id: null, body: 'anon q', approved: false })).error);
ok('member app cannot ask as someone else', !!(await anon.from('questions').insert({ asker_id: mem.uid, body: 'x', approved: false })).error);
ok('member app question waits for approval', !((await anon.from('questions').select('body')).data || []).some((q) => q.body === 'anon q'));
ok('member app registers push token', !(await anon.rpc('register_push_token', { p_token: 'ExponentPushToken[anon-test-1]', p_platform: 'android' })).error);
ok('member app cannot upload', !!(await anon.storage.from('media').upload('gatherings/x.png', new Blob(['x'], { type: 'image/png' }), { contentType: 'image/png' })).error);
ok('member sees only own member row', ((await mem.from('members').select('id')).data || []).length === 1);
const file = await fetch(sig.data.signedUrl);
ok('signed link downloads the uploaded file', (await file.text()).startsWith('%PDF'));
ok('delete without a filter is refused', !!(await admin.from('chat_messages').delete()).error);
const before = (await admin.from('members').select('id', { count: 'exact', head: true })).count;
await teacher.from('chat_messages').delete().eq('sender_id', mem.uid);
ok("teacher cannot delete others' chat", ((await mem.from('chat_messages').select('id')).data || []).length === 1);
ok('member count unchanged by refused deletes', (await admin.from('members').select('id', { count: 'exact', head: true })).count === before);
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
