# Wlude Yared (ውሉደ ያሬድ ዘ-ጃቴ)

- **Website + API**: this folder (Next.js 16). The API is in `app/api` and `lib/server`.
- **Phone app**: `mobile/` (Expo / React Native), see `mobile/README.md`.
- **Database**: Prisma Postgres. Tables are in `prisma/schema.prisma`.
- **Files** (posters, zema audio, books, chat photos): Cloudflare R2.
- **Sign-in**: email + password (and Google, if set up), handled by this server.

Who may see and change what (members, teachers, staff, admins, main admin) is decided
on the server in `lib/server/policies.js`, `lib/server/rpc.js` and `lib/server/storage.js`.

## Set up (once)

1. `npm install`
2. Copy `.env.example` to `.env` and fill it in (Prisma connection string, `AUTH_SECRET`,
   R2 keys; Google and Resend are optional).
3. Create the tables in Prisma Postgres: `npm run db:deploy`
4. In Cloudflare R2, create the bucket named in `S3_BUCKET` and add a CORS rule that allows
   `PUT` and `GET` from your website's address (the phone app needs no CORS).
5. On Vercel, add the same variables from `.env` under Project → Settings → Environment Variables.

## Move the old data from Supabase (once)

Add `SUPABASE_DB_URL` (Supabase → Project Settings → Database → connection string) to `.env`, then:

```bash
npm run db:migrate-from-supabase              # dry run: shows what would be copied
npm run db:migrate-from-supabase -- --go      # copies accounts and all tables
```

For files too, also add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` and pass `--go --files`.
Members keep their passwords. The script only reads from Supabase.

## Test locally (Docker)

```bash
docker run -d --name wy-pg -e POSTGRES_PASSWORD=postgres -p 54330:5432 postgres:17-alpine
docker run -d --name wy-s3 -p 9090:9090 -e COM_ADOBE_TESTING_S3MOCK_STORE_INITIAL_BUCKETS=wy-files adobe/s3mock
```

Create `.env.local` (it overrides `.env`) pointing at them: `DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54330/postgres`,
`S3_ENDPOINT=http://127.0.0.1:9090`, `S3_BUCKET=wy-files`, any `S3_ACCESS_KEY_ID`/`S3_SECRET_ACCESS_KEY`,
`S3_REGION=us-east-1`, an `AUTH_SECRET`. Then:

```bash
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54330/postgres npx prisma migrate deploy
node --env-file=.env.local scripts/seed-local.mjs --reset   # test accounts are listed in this file
npm run dev
node scripts/api-test.local.mjs                             # 67 permission checks
```

## Changing the database

Edit `prisma/schema.prisma`, then `npx prisma migrate dev --name <change>` against a local
database, and `npm run db:schema-map`. A new table is unreachable from the app until it has
rules in `lib/server/policies.js`.
