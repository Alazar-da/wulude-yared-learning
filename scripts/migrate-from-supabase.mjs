// One-time copy of everything from the old Supabase project into Prisma Postgres.
//
// What it copies:
//   • sign-in accounts (auth.users). Passwords keep working, because Supabase stored
//     bcrypt hashes and the new server checks the same kind. Google accounts are
//     linked to the same person by their Google id.
//   • every app table (members, posts, quizzes, chat, zema, library, gatherings ...),
//     only the columns both databases have.
//   • with --files: every uploaded file, from Supabase Storage to Cloudflare R2.
//
// It only READS from Supabase. It refuses to write into a Prisma database that
// already has members, unless you pass --force.
//
// Needs in .env (or the environment):
//   DATABASE_URL               the Prisma Postgres connection string (target)
//   SUPABASE_DB_URL            Supabase → Project Settings → Database → Connection string (URI, session pooler)
//   for --files also: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and the R2/S3 settings from .env.example
//
// Run (after `npx prisma migrate deploy`):
//   node --env-file=.env scripts/migrate-from-supabase.mjs            # data only, dry run
//   node --env-file=.env scripts/migrate-from-supabase.mjs --go       # data
//   node --env-file=.env scripts/migrate-from-supabase.mjs --go --files
import pg from 'pg';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

const args = new Set(process.argv.slice(2));
const GO = args.has('--go');
const FILES = args.has('--files');
const FORCE = args.has('--force');

const { SUPABASE_DB_URL, DATABASE_URL } = process.env;
if (!SUPABASE_DB_URL || !DATABASE_URL) {
  console.error('Set SUPABASE_DB_URL (source) and DATABASE_URL (target).');
  process.exit(1);
}
if (SUPABASE_DB_URL === DATABASE_URL) {
  console.error('Source and target are the same database.');
  process.exit(1);
}

// Order matters: a row must come after the rows it points to.
const TABLES = [
  'members', 'posts', 'post_views', 'questions', 'schedule_changes', 'quizzes', 'quiz_questions',
  'quiz_attempts', 'chat_messages', 'zema', 'library_items', 'announcements', 'notifications',
  'notification_reads', 'push_tokens', 'gatherings', 'gathering_codes', 'attendance',
];

const src = new pg.Client({ connectionString: SUPABASE_DB_URL });
const dst = new pg.Client({ connectionString: DATABASE_URL });
await src.connect();
await dst.connect();
// Read-only on Supabase, enforced by the database itself.
await src.query('set session characteristics as transaction read only');

async function columns(client, table) {
  const r = await client.query(
    `select column_name, data_type, is_nullable from information_schema.columns
     where table_schema = 'public' and table_name = $1 order by ordinal_position`,
    [table]
  );
  return r.rows;
}

const existing = await dst.query('select count(*)::int n from members');
if (existing.rows[0].n > 0 && !FORCE) {
  console.error(`The Prisma database already has ${existing.rows[0].n} members. Stopping (use --force to add anyway).`);
  process.exit(1);
}

console.log(GO ? 'Copying…' : 'DRY RUN (nothing is written). Add --go to copy.');
const report = [];

// ---------- accounts ----------
const users = (
  await src.query(
    `select u.id, lower(u.email) email, u.encrypted_password, u.created_at, u.last_sign_in_at,
            (select i.provider_id from auth.identities i where i.user_id = u.id and i.provider = 'google' limit 1) google_sub
     from auth.users u where u.email is not null and u.deleted_at is null`
  )
).rows;
report.push(['accounts', users.length]);

// ---------- foreign keys in the target (to drop links to rows that no longer exist) ----------
const fks = (
  await dst.query(
    `select tc.table_name, kcu.column_name, ccu.table_name ref_table, c.is_nullable
     from information_schema.table_constraints tc
     join information_schema.key_column_usage kcu on kcu.constraint_name = tc.constraint_name
     join information_schema.constraint_column_usage ccu on ccu.constraint_name = tc.constraint_name
     join information_schema.columns c on c.table_name = tc.table_name and c.column_name = kcu.column_name and c.table_schema = 'public'
     where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = 'public'`
  )
).rows;

const copied = {}; // table -> Set of primary ids copied (for FK checks)
const plans = [];
for (const table of TABLES) {
  const have = await src.query(`select to_regclass('public.${table}') t`);
  if (!have.rows[0].t) {
    report.push([table, 'not in Supabase, skipped']);
    continue;
  }
  const s = await columns(src, table);
  const d = await columns(dst, table);
  const srcNames = new Set(s.map((c) => c.column_name));
  const shared = d.filter((c) => srcNames.has(c.column_name));
  const missing = d.filter((c) => !srcNames.has(c.column_name) && c.is_nullable === 'NO').map((c) => c.column_name);
  const extra = s.filter((c) => !d.some((x) => x.column_name === c.column_name)).map((c) => c.column_name);
  const rows = (await src.query(`select ${shared.map((c) => `"${c.column_name}"`).join(', ')} from public.${table}`)).rows;
  plans.push({ table, shared, rows });
  report.push([table, rows.length, extra.length ? `Supabase-only columns not copied: ${extra.join(', ')}` : '', missing.length ? `(target needs ${missing.join(', ')})` : '']);
}

for (const r of report) console.log(' ', r.filter((x) => x !== '').join('  '));
if (!GO) {
  await src.end();
  await dst.end();
  process.exit(0);
}

await dst.query('begin');
try {
  for (const u of users) {
    await dst.query(
      `insert into users (id, email, password_hash, google_sub, created_at, last_sign_in_at)
       values ($1, $2, $3, $4, $5, $6) on conflict do nothing`,
      [u.id, u.email, u.encrypted_password || null, u.google_sub, u.created_at, u.last_sign_in_at]
    );
  }

  for (const { table, shared, rows } of plans) {
    const tableFks = fks.filter((f) => f.table_name === table);
    let skipped = 0;
    let inserted = 0;
    for (const row of rows) {
      let drop = false;
      for (const f of tableFks) {
        const v = row[f.column_name];
        if (v == null) continue;
        const ok = await dst.query(`select 1 from "${f.ref_table}" where id = $1`, [v]).catch(() => ({ rowCount: 1 }));
        if (ok.rowCount) continue;
        if (f.is_nullable === 'YES') row[f.column_name] = null; // e.g. created_by of a deleted member
        else drop = true;
      }
      if (drop) {
        skipped++;
        continue;
      }
      const vals = shared.map((c) =>
        c.data_type === 'json' || c.data_type === 'jsonb' ? (row[c.column_name] == null ? null : JSON.stringify(row[c.column_name])) : row[c.column_name]
      );
      await dst.query(
        `insert into "${table}" (${shared.map((c) => `"${c.column_name}"`).join(', ')})
         values (${shared.map((_, i) => `$${i + 1}`).join(', ')}) on conflict do nothing`,
        vals
      );
      inserted++;
    }
    // next new row continues after the copied ids
    if (shared.some((c) => c.column_name === 'id')) {
      const seq = await dst.query(`select pg_get_serial_sequence('"${table}"', 'id') s`);
      if (seq.rows[0].s)
        await dst.query(`select setval($1, greatest(coalesce((select max(id) from "${table}"), 0), 1), (select count(*) > 0 from "${table}"))`, [seq.rows[0].s]);
    }
    copied[table] = inserted;
    console.log(`  ${table}: ${inserted} copied${skipped ? `, ${skipped} skipped (point to deleted rows)` : ''}`);
  }
  await dst.query('commit');
  console.log(`Data copied. ${users.length} accounts can sign in with their old passwords.`);
} catch (e) {
  await dst.query('rollback');
  console.error('Stopped, nothing was saved:', e.message);
  process.exit(1);
}

// ---------- files ----------
if (FILES) {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error('For --files set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
    process.exit(1);
  }
  const s3 = new S3Client({
    region: process.env.S3_REGION || 'auto',
    endpoint: process.env.S3_ENDPOINT || `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    forcePathStyle: !!process.env.S3_ENDPOINT,
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY },
  });
  const headers = { Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, apikey: SUPABASE_SERVICE_ROLE_KEY };
  // file list straight from the storage table (read-only)
  const objs = (await src.query(`select bucket_id, name, metadata->>'mimetype' mime from storage.objects where bucket_id in ('media','zema','library') order by bucket_id, name`)).rows;
  let n = 0;
  for (const o of objs) {
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/authenticated/${o.bucket_id}/${o.name.split('/').map(encodeURIComponent).join('/')}`, { headers });
    if (!res.ok) {
      console.warn(`  could not download ${o.bucket_id}/${o.name} (${res.status})`);
      continue;
    }
    const body = Buffer.from(await res.arrayBuffer());
    await s3.send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET, Key: `${o.bucket_id}/${o.name}`, Body: body, ContentType: o.mime || res.headers.get('content-type') || undefined }));
    if (++n % 25 === 0) console.log(`  ${n}/${objs.length} files`);
  }
  console.log(`Files copied: ${n} of ${objs.length}.`);
}

await src.end();
await dst.end();
