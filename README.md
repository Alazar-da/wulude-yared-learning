# Wulude Yared (ውሉደ ያሬድ ዘ-ጃቴ)

A members' app for the deacons' association of Jate Kidane Mihret Cathedral
(የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል ዲያቆናት ማኅበር). It has a phone app
(Android/iOS) and a website, and both share one server and one database. Everything
on screen is in Amharic, with dates in the Ethiopian calendar.

There are **two phone apps** made from the same code in `mobile/`:

| App | Who uses it | Sign-in |
|---|---|---|
| **Wulude Yared** (member app) | Every member | None. Open it and use it. |
| **Wulude Yared Admin** (admin app) | The admin | Username and password from the server's `.env` (`ADMIN_USERNAME`, `ADMIN_PASSWORD`) |

The website is for the admin too, with the same username and password. There is no
sign-up and no Google sign-in. The admin adds every member (title, name, phone) and takes
attendance for every gathering, so members who have no phone are still counted.

This is a learning project. It shows a full stack built from parts that are common
in real apps: a React Native phone app (built as two apps), a Next.js website with its
own API, a PostgreSQL database through Prisma, file storage on Cloudflare R2, token
sign-in, permissions checked on the server and push notifications.

---

## What the apps do

### Member app (no sign-in)
| Feature | What it does |
|---|---|
| **Home** | Next Sunday's class time, pinned announcements, gatherings and the latest posts (posters, audio lessons, text). |
| **Zema library (የዜማ ቤት)** | Hymns by type (ወረብ, መዝሙር, ቅዳሴ …), mode (ግዕዝ, ዕዝል, አራራይ) and season, with lyrics, adjustable text size, audio and notation sheets, plus favourites saved on the phone. |
| **E-library (ቤተ መጻሕፍት)** | Books (PDF/EPUB), audio, video and documents to open or download. Audio lessons can be saved for listening offline. |
| **Gatherings** | Upcoming and past gatherings with their picture, date, place and description. |
| **Questions & answers** | Ask a question without giving a name. Answered questions are shown to everyone. |
| **Notifications** | Announcements and messages from the admin, with an unread count kept on the phone. Push notifications arrive even when the app is closed. |
| **Schedule** | The Sunday class time and any changes to it. |

### Admin app and website (username + password from `.env`)
| Feature | What it does |
|---|---|
| **Members** | Add a member with title (ዲ/ን, ቀ/ስ, መ/ር, or another typed title), name and phone number; other details are optional. Edit, delete, and keep a private note. |
| **Gatherings** | Create, edit and delete gatherings: name, date and time, picture, description, place and who it is for. Saving sends a notification to the member app. |
| **Attendance** | Mark each member present, late, excused or absent, or mark everyone left over as absent in one tap. |
| **Attendance report** | Each member's attendance rate over 30 days, 3 months, 1 year or all time. |
| **Posts** | Posters, photos, audio lessons and text. |
| **Zema and e-library** | Add, edit and delete hymns and library items, with audio, notation, PDFs and covers. |
| **Announcements and notifications** | Publish, pin and expire announcements, and send push notifications. |
| **Questions** | Answer members' questions and choose which are shown. |
| **Schedule and analytics** | Change the Sunday times, and see member statistics. |

### Who can see what
| | Can |
|---|---|
| Member app (no account) | Read content: posts, zema, library, gatherings, announcements, notifications to everyone, answered questions. Ask a question. It never sees the member list or attendance. |
| Admin | Everything. |

These rules are enforced on the server, not only hidden in the app.

---

## How it is built

```
 Member app + admin app (Expo)          Website (Next.js, admin)
        │                                        │
        └──── HTTPS (+ token for the admin) ─────┘
                             │
                  Next.js API  (app/api/[...path])
                  ├─ admin sign-in ...... lib/server/adminAuth.js, auth.js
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
- **Two apps from one codebase.** `mobile/app.config.js` reads `APP_VARIANT` and gives the
  admin app its own name, icon and Android package, so both can be installed side by side.
  The screens check `IS_ADMIN_APP` (`mobile/src/lib/variant.js`).
- **Public reads, admin writes.** A request without a token is the member app: the rules in
  `policies.js` let it read content but never member details.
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
   - R2: `R2_ACCOUNT_ID`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET`
3. Create the tables: `npm run db:deploy` (already done for the current Prisma database)
4. In Cloudflare R2, create the bucket and add a CORS rule that allows `GET` and `PUT`
   from the website's address.
5. Run the website and API: `npm run dev`, then open http://localhost:3000
6. Run the phone apps: put the website's address in `mobile/.env.local` as
   `EXPO_PUBLIC_API_URL=http://<your-computer's-IP>:3000`, then in `mobile` run
   `npm start` (member app) or `npm run start:admin` (admin app) and scan the QR code with Expo Go.
7. To deploy on Vercel, add the same variables from `.env` under Project → Settings → Environment Variables.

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
2. Build the two Android apps in Expo's cloud. In `mobile`, run `npx eas-cli login`, then:
   ```bash
   npx eas-cli build -p android --profile member   # Wulude Yared (members)
   npx eas-cli build -p android --profile admin    # Wulude Yared Admin
   ```
   Each gives a link to an APK. The website's address is built into the apps from
   `mobile/eas.json` (`env.EXPO_PUBLIC_API_URL` in each profile), so rebuild if your
   computer's IP changes. For a real release, deploy the website (for example to Vercel),
   put its https address in the `production` and `production-admin` profiles and build those.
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
- Notifications reach phones that have the member app installed; members without a
  phone are not notified.
- The member app has no account, so anyone with it can read the content. Nothing private
  (member names, phones, attendance) is ever sent to it.
- Chat, quizzes and personal profiles are still in the code from the earlier version but
  are hidden, since members no longer sign in.
- Phone push notifications need a real build (EAS), not Expo Go.
