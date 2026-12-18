import { createApiClient } from '../lib/apiClient.js';
// LOCAL TESTING ONLY: permission checks against the dev server + seeded local database.
//   node --env-file=.env.local scripts/seed-local.mjs  (on an empty database), npm run dev, then:
//   node scripts/api-test.local.mjs
const URL = 'http://localhost:3000';
const PW = 'WyLocalTest-2026';
let fails = 0;
const ok = (label, cond, extra = '') => { if (!cond) fails++; console.log(cond ? 'PASS' : 'FAIL', label, cond ? '' : extra); };
function memStore() { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; }
async function login(email) {
  const c = createApiClient({ url: URL, storage: memStore(), detectSessionInUrl: false });
  const { data, error } = await c.auth.signInWithPassword({ email, password: PW });
  if (error) throw new Error(email + ': ' + error.message);
  c.uid = data.user.id;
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

// sign-up, sign-in errors, anonymous access, file contents, safety
const anon = createApiClient({ url: URL, storage: memStore(), detectSessionInUrl: false });
ok('anonymous sees no members', ((await anon.from('members').select('id')).data || []).length === 0);
ok('anonymous cannot call rpc', !!(await anon.rpc('get_quiz_questions', { p_quiz_id: '1' })).error);
ok('wrong password rejected', !!(await anon.auth.signInWithPassword({ email: 'member@test.local', password: 'nope' })).error);
const email = `new${Date.now()}@test.local`;
const su = await anon.auth.signUp({ email, password: 'secret123' });
ok('sign up returns a session', !!su.data?.session?.access_token, JSON.stringify(su.error));
ok('duplicate sign up rejected', !!(await createApiClient({ url: URL, storage: memStore(), detectSessionInUrl: false }).auth.signUp({ email, password: 'secret123' })).error);
const reg = await anon.from('members').insert({ id: su.data.user.id, full_name: 'New', phone: '1', parish: 'p', birth_year: 1990, data_consent_at: new Date().toISOString(), status: 'pending', role: 'member' });
ok('new user fills membership form', !reg.error, JSON.stringify(reg.error));
ok('new user cannot self-approve', !!(await anon.from('members').insert({ id: su.data.user.id, full_name: 'x', phone: '1', parish: 'p', birth_year: 1990, data_consent_at: new Date().toISOString(), status: 'approved', role: 'member' })).error);
ok('member sees only own member row', ((await mem.from('members').select('id')).data || []).length === 1);
ok('pending sees no roster', ((await createApiClient({ url: URL, storage: memStore(), detectSessionInUrl: false }).from('members_public').select('id')).data || []).length === 0);
const file = await fetch(sig.data.signedUrl);
ok('signed link downloads the uploaded file', (await file.text()).startsWith('%PDF'));
ok('delete without a filter is refused', !!(await admin.from('chat_messages').delete()).error);
const before = (await admin.from('members').select('id', { count: 'exact', head: true })).count;
await teacher.from('chat_messages').delete().eq('sender_id', mem.uid);
ok("teacher cannot delete others' chat", ((await mem.from('chat_messages').select('id')).data || []).length === 1);
ok('member count unchanged by refused deletes', (await admin.from('members').select('id', { count: 'exact', head: true })).count === before);
const pw = await su.data && (await anon.auth.updateUser({ password: 'newsecret1' }));
ok('change password', !pw.error, JSON.stringify(pw.error));
ok('old session stops working after password change', !!(await createApiClient({ url: URL, storage: memStore(), detectSessionInUrl: false }).auth.signInWithPassword({ email, password: 'secret123' })).error);

console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
