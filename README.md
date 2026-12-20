# Wulude Yared (ውሉደ ያሬድ ዘ-ጃቴ)

A members' app for the deacons' association of Jate Kidane Mihret Cathedral
(የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል ዲያቆናት ማኅበር). It has a phone app
(Android/iOS) and a website, and both share one server and one database. Everything
on screen is in Amharic, with dates in the Ethiopian calendar.

There is **one phone app** and a website, with two ways to sign in:

| Who | Signs in with | Then |
|---|---|---|
| Members | **Gmail (Google)** | A new member fills in the membership form and waits. An admin approves them and gives them a role. |
| The admin | Username and password from the server's `.env` (`ADMIN_USERNAME`, `ADMIN_PASSWORD`), under "🔐 የአስተዳዳሪ መግቢያ" on the sign-in screen | Goes straight to the admin hub. |

Everyone stays signed in: the app renews its token each time it opens (sessions last 60 days
from the last use). The admin can also add members who have no phone (title, name, phone)
and take attendance for every gathering, so those members are still counted.

This is a learning project. It shows a full stack built from parts that are common
in real apps: a React Native phone app, a Next.js website with its own API, a PostgreSQL
database through Prisma, file storage on Vercel Blob, Google sign-in, role-based
permissions checked on the server and push notifications.

---

## What the app does

### For every approved member
| Feature | What it does |
|---|---|
| **Gmail sign-in and membership form** | Name, Christian name, phone, Telegram, birth date (Ethiopian calendar), parish, address (ሰፈር), ordained or not and the year, study or work, talent, Abinet school (4 houses), service department, confessor father, Sunday school. Members under 18 need a guardian's consent. |
| **Home** | Next Sunday's class time, pinned announcements, gatherings and the latest posts (posters, audio lessons, text). |
| **Zema library (የዜማ ቤት)** | Hymns by type (ወረብ, መዝሙር, ቅዳሴ …), mode (ግዕዝ, ዕዝል, አራራይ) and season, with lyrics, text size, audio and notation sheets, plus favourites. |
| **E-library (ቤተ መጻሕፍት)** | Books (PDF/EPUB), audio, video and documents to open, or download where allowed. |
| **Quizzes** | Multiple-choice, true/false and short-answer quizzes, graded on the server. |
| **Questions & answers** | Ask a question (with a photo or voice note); answered questions are shown to everyone. |
| **Chat** | Text, photos and voice messages for all members. |
| **Gatherings & attendance** | Upcoming and past gatherings with picture and description, and your own attendance rate. |
| **Notifications** | Announcements and messages, with an unread count and phone push notifications. |
| **Profile** | View and edit your details and photo, and turn on the weekly Sunday reminder. |

### Roles
| Role | Can |
|---|---|
| Waiting (pending) | Only the "waiting for approval" screen. |
| Member | Everything above. |
| Teacher | Plus: make quizzes and their questions, answer and approve questions, upload posts, audio, zema and library files, announcements, gatherings and attendance. |
| Admin | Plus: approve or reject new members and give them the member or teacher role, add, edit and delete members. |
| Main admin (the `.env` admin) | Everything, including making or removing admins. |

Every post and library item has two dropdowns: **who sees it** (all members, ordained
deacons/priests only, or those not ordained) and **may it be downloaded** (in the app only,
or download/offline allowed).

These rules are enforced on the server, not only hidden in the app.

---

## How it is built

```
 Phone app (Expo)                       Website (Next.js)
        │                                        │
        └──────────── HTTPS + sign-in token ─────┘
                             │
                  Next.js API  (app/api/[...path])
                  ├─ sign-in ............ googleAuth.js (members), adminAuth.js (.env admin), auth.js
                  ├─ permissions ........ lib/server/policies.js
                  ├─ table queries ...... lib/server/db.js
                  ├─ server functions ... lib/server/rpc.js (quiz grading, check-in, reports)
                  ├─ push notifications . lib/server/push.js (Expo push service)
                  └─ file links ......... lib/server/storage.js
                             │                         │
                   Prisma Postgres               Cloudflare R2
                   (prisma/schema.prisma)        (files, via signed links)
```

| Part | Technology | Where |
|---|---|---|
| Phone apps | Expo SDK 58, React Native, Expo Router; two variants from `mobile/app.config.js` | `mobile/` |
| Website | Next.js 16, React 19, Tailwind CSS | `app/`, `components/` |
| API | Next.js route handler (one catch-all route) | `app/api/[...path]/route.js` |
| Database | PostgreSQL on Prisma Postgres, Prisma ORM 7 | `prisma/` |
| Files | Vercel Blob (private) on Vercel; Cloudflare R2 or any S3 service otherwise | `lib/server/storage.js` |
| Admin sign-in | Username and password from `.env`, JWT tokens (`jose`) | `lib/server/adminAuth.js`, `auth.js` |
| Push | Expo push notifications | `lib/server/push.js`, `mobile/src/lib/push.js` |

### Ideas worth studying in this code
- **One client, two apps.** `lib/apiClient.js` gives the website and the phone app the
  same calls (`api.from('zema').select('*').eq('id', 5)`, `api.rpc('check_in', …)`,
  `api.storage.from('library').upload(…)`). The phone app has a copy in
  `mobile/src/lib/apiClient.js`.
- **Permissions as data.** Each table has a rule in `lib/server/policies.js`: which rows
  you can read (a Prisma `where`), and whether a new or changed row is allowed. A write
  runs in a transaction and is checked *after* it happens, so a bad change is rolled back.
- **Signed file links.** The server never handles file bytes. It checks the rules, then
  gives the app a link that works for a few minutes to upload to or download from R2.
- **Google sign-in done by the server.** `lib/server/googleAuth.js` runs the OAuth code
  flow and sends the browser back to the website or to the app (`wuludeyared://auth/callback`)
  with a token, so the phone never holds a Google secret.
- **Ethiopian calendar.** `lib/ethiopianDate.js` converts dates and ages.
- **Offline.** The app caches the last data it saw and saves audio lessons on the phone.

---

## Set up

You need Node.js 20 or newer.

1. `npm install` (this also generates the Prisma client)
2. Copy `.env.example` to `.env` and fill it in:
   - `DATABASE_URL`: the Prisma Postgres connection string
   - `AUTH_SECRET`: 32 or more random characters, for example from
     `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   - `SITE_URL`: the website's address
   - `ADMIN_USERNAME` and `ADMIN_PASSWORD`: the admin's sign-in (and optional `ADMIN_NAME`)
   - `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`: for members' Gmail sign-in (see below)
   - R2: `R2_ACCOUNT_ID`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET`
3. Create the tables: `npm run db:deploy` (already done for the current Prisma database)
4. In Cloudflare R2, create the bucket and add a CORS rule that allows `GET` and `PUT`
   from the website's address.
5. Run the website and API: `npm run dev`, then open http://localhost:3000
6. Run the phone apps: put the website's address in `mobile/.env.local` as
   `EXPO_PUBLIC_API_URL=http://<your-computer's-IP>:3000`, then in `mobile` run
   `npm start` and scan the QR code with Expo Go. (Gmail sign-in needs a real build; in Expo Go
   use the admin sign-in.)
7. To deploy on Vercel, add the same variables from `.env` under Project → Settings → Environment Variables.

**Gmail sign-in:** in [Google Cloud Console](https://console.cloud.google.com/apis/credentials),
create an OAuth client ID of type *Web application*. Add the authorised redirect URI
`https://wulude-yared-learning.vercel.app/api/auth/google/callback` (and
`http://localhost:3000/api/auth/google/callback` for local testing). Put its client ID and
secret in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (in `.env` and in Vercel), then redeploy.
While the OAuth consent screen is in "Testing", add the members' Gmail addresses as test users,
or publish it.

**The admin:** set `ADMIN_USERNAME` and `ADMIN_PASSWORD` in `.env` and restart the server.
Changing the password there signs the admin out everywhere at the next sign-in.
After 5 wrong tries the sign-in waits 15 minutes.

### The live site on Vercel
The website and API run at **https://wulude-yared-learning.vercel.app** (Vercel project
`wulude-yared-learning`, code in https://github.com/Alazar-da/wulude-yared-learning).
- Settings are under Vercel → Project → Settings → Environment Variables: `DATABASE_URL`,
  `AUTH_SECRET`, `SITE_URL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_NAME`, and
  `BLOB_READ_WRITE_TOKEN` (added by the Blob store). After changing one, redeploy.
- Uploaded files go to a private **Vercel Blob** store, through short-lived signed links.
- Deploy again with `npx vercel deploy --prod` in the project folder, or by pushing to `main`
  once the GitHub repo is connected to the Vercel project.
- The phone app builds in `mobile/eas.json` already point at this address.

### Run it on your computer and phone (same Wi-Fi)
1. `npm run build`, then `npx next start -H 0.0.0.0 -p 3000`. The site is at
   `http://<your-computer's-IP>:3000` (find the IP with `ipconfig`). Allow Node.js through
   Windows Firewall when asked, or phones can't reach it.
2. Build the Android app in Expo's cloud. In `mobile`, run `npx eas-cli login`, then:
   ```bash
   npx eas-cli build -p android --profile preview
   ```
   It gives a link to an APK. The website's address is built into the app from
   `mobile/eas.json` (`env.EXPO_PUBLIC_API_URL`); it is the Vercel site now.
   (A local `gradlew` build on Windows fails on the 260-character path limit unless long
   paths are turned on.)
3. Without Cloudflare R2 you can use the local file store from "Testing locally" by
   setting `S3_ENDPOINT=http://<your-computer's-IP>:9090` (files then live only on this computer).

### Moving data from the old Supabase version
Add `SUPABASE_DB_URL` to `.env`, then run `npm run db:migrate-from-supabase` (a dry run that
only shows what would be copied), then add `-- --go` to actually copy it. Accounts keep
their passwords. Add `--files` (with `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`) to copy
uploaded files to R2 too. The script only reads from Supabase.

### Testing locally with Docker
```bash
docker run -d --name wy-pg -e POSTGRES_PASSWORD=postgres -p 54330:5432 postgres:17-alpine
docker run -d --name wy-s3 -p 9090:9090 -e COM_ADOBE_TESTING_S3MOCK_STORE_INITIAL_BUCKETS=wy-files adobe/s3mock
```
Create `.env.local` (it overrides `.env`):
```
DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54330/postgres"
AUTH_SECRET=local-test-secret-local-test-secret-123456
SITE_URL=http://localhost:3000
S3_ENDPOINT=http://127.0.0.1:9090
S3_REGION=us-east-1
S3_ACCESS_KEY_ID=test
S3_SECRET_ACCESS_KEY=test
S3_BUCKET=wy-files
ADMIN_USERNAME=testadmin
ADMIN_PASSWORD=<any test password>
```
Then:
```bash
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54330/postgres npx prisma migrate deploy
node --env-file=.env.local scripts/seed-local.mjs --reset   # test accounts are listed in this file
npm run dev
node --env-file=.env.local scripts/api-test.local.mjs       # permission checks
```

### Changing the database
1. Edit `prisma/schema.prisma`.
2. Run `npx prisma migrate dev --name <what-changed>` against a **local** database
   (pass `DATABASE_URL` explicitly so it never touches the real one).
3. Run `npx prisma generate` and `npm run db:schema-map`.
4. Give any new table rules in `lib/server/policies.js`. A table without rules cannot be reached.

---

## Folder map
```
app/                 website pages, plus app/api (the API)
components/          website components
lib/apiClient.js     the client shared by the website and the phone app
lib/server/          API code: auth, permissions, queries, functions, files, push
prisma/              database schema and migrations
scripts/             data copy from Supabase, local seed data, API tests
mobile/              the phone app (Expo); its screens are in mobile/src/app
legacy-supabase/     the old Supabase SQL, for reference only
```

## Known limits
- Notifications reach members who have the app; members added by an admin without a
  phone are not notified.
- If a member the admin added later signs in with Gmail themselves, they appear twice and
  an admin should delete the older entry.
- Phone push notifications need a real build (EAS), not Expo Go.
