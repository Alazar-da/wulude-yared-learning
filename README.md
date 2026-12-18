# Wulude Yared (ውሉደ ያሬድ ዘ-ጃቴ)

A members' app for the deacons' association of Jate Kidane Mihret Cathedral
(የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል ዲያቆናት ማኅበር). It has a phone app
(Android/iOS) and a website, and both share one server and one database. Everything
on screen is in Amharic, with dates in the Ethiopian calendar.

Members do not need to sign in. Admins can add every member (title, name, phone) and
take attendance for every gathering themselves; members who have a phone can also use
the app to follow lessons, zema and announcements.

This is a learning project. It shows a full stack built from parts that are common
in real apps: a React Native phone app, a Next.js website with its own API, a
PostgreSQL database through Prisma, file storage on Cloudflare R2, sign-in with
tokens, role-based permissions and push notifications.

---

## What the app does

### For every member
| Feature | What it does |
|---|---|
| **Sign up and sign in** | Email and password, or Google. "Forgot password" sends a reset link by email. |
| **Membership form** | A new user fills in their details (name, Christian name, phone, birth date in the Ethiopian calendar, parish, education, talents, Abinet school and more). An admin then approves them. Members under 18 need a guardian's consent. |
| **Home** | A greeting, next Sunday's class time, pinned announcements, gatherings and the latest posts (posters, audio lessons, text). |
| **Posts** | Audio lessons, pictures and text from teachers, filtered by type. Audio lessons can be saved for listening offline. |
| **Zema library (የዜማ ቤት)** | Hymns by type (ወረብ, መዝሙር, ቅዳሴ …), mode (ግዕዝ, ዕዝል, አራራይ) and season, with lyrics, adjustable text size, audio and notation sheets, plus favourites. |
| **E-library (ቤተ መጻሕፍት)** | Books (PDF/EPUB), audio, video and documents to open or download. |
| **Quizzes** | Multiple-choice, true/false and short-answer quizzes. Answers are graded on the server, so the correct answers never reach the phone before submitting. Optional attempt limits. |
| **Questions & answers** | Members ask spiritual questions (with an optional photo or voice note). Teachers answer, and approved questions become visible to everyone. |
| **Group chat** | Text, photos and voice messages for all members, refreshed every few seconds. |
| **Gatherings & attendance** | Upcoming and past gatherings (Sunday class, zema practice, meetings, services, events), each with its picture and description. Each member sees their own attendance rate. If an admin turns on self check-in for a gathering, members can tap "ተገኝቻለሁ" and type the code shown on screen. |
| **Announcements & notifications** | Urgent, important and normal announcements, plus a notification inbox with an unread count. Phone push notifications arrive even when the app is closed. |
| **Schedule** | The Sunday class time and any changes to it. |
| **Profile** | View and edit your own details and photo, and turn on the weekly Sunday reminder alarm. |

### For teachers and staff
| Feature | What it does |
|---|---|
| **Posts** | Publish posters, audio lessons and text, choosing who sees them (everyone, ordained members only, or non-ordained members only). |
| **Zema and e-library management** | Add, edit and delete hymns and library items, and upload audio, notation, PDFs and covers. |
| **Quiz builder** | Create quizzes and questions, and see results. |
| **Answer questions** | Answer and approve members' questions. |
| **Gatherings** | Create, edit and delete gatherings: name, date and time, picture, description, place and who it is for. Saving can send a notification (in the app and as a phone push). Self check-in is off by default. Also on the website (`/admin/gatherings`). |
| **Attendance sheet** | Mark each member present, late, excused or absent, or mark everyone left over as absent in one tap. Members without an account are on the sheet too. Works in the app and on the website. |
| **Attendance report** | Each member's attendance rate over 30 days, 3 months, 1 year or all time. |
| **Announcements and notifications** | Publish, pin and expire announcements, and send push notifications. |
| **Analytics** | Members, quiz results and post views. |

### For admins
| Feature | What it does |
|---|---|
| **Approve members** | Approve, reject or suspend people who signed up (staff can too). |
| **Add members quickly** | Title (ዲ/ን, ቀ/ስ, መ/ር, or another typed title), name and phone number. Other details are optional. This is for people without the app, such as children or elders, and they still appear on attendance sheets. Works in the phone app and on the website. |
| **Edit and delete members** | Edit every detail of a member and keep a private admin note. |
| **Main admin only** | Change roles (member, teacher, staff, admin) and remove other admins. |

### Who can do what
| Role | Can do |
|---|---|
| Pending member | Their own profile, announcements and chat. Nothing else until approved. |
| Member | Everything in "For every member". |
| Teacher | Plus content, quizzes, answers, gatherings, attendance and analytics. |
| Staff | Plus approving, adding and editing members. |
| Admin | Plus deleting members. |
| Main admin | Everything, including changing roles. |

These rules are enforced on the server, not only hidden in the app.

---

## How it is built

```
 Phone app (Expo / React Native)        Website (Next.js pages)
        │                                        │
        └──────────── HTTPS + sign-in token ─────┘
                             │
                  Next.js API  (app/api/[...path])
                  ├─ sign-in ............ lib/server/auth.js, authRoutes.js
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
| Phone app | Expo SDK 58, React Native, Expo Router | `mobile/` |
| Website | Next.js 16, React 19, Tailwind CSS | `app/`, `components/` |
| API | Next.js route handler (one catch-all route) | `app/api/[...path]/route.js` |
| Database | PostgreSQL on Prisma Postgres, Prisma ORM 7 | `prisma/` |
| Files | Cloudflare R2 (S3-compatible) | `lib/server/storage.js` |
| Sign-in | JWT tokens (`jose`), bcrypt passwords, Google OAuth, Resend email | `lib/server/auth*.js` |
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
- **Server-side grading.** Quiz answers stay on the server (`submit_quiz` in `rpc.js`).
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
   - R2: `R2_ACCOUNT_ID`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET`
   - optional: `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, `RESEND_API_KEY` and `MAIL_FROM`
3. Create the tables: `npm run db:deploy` (already done for the current Prisma database)
4. In Cloudflare R2, create the bucket and add a CORS rule that allows `GET` and `PUT`
   from the website's address.
5. Run the website and API: `npm run dev`, then open http://localhost:3000
6. Run the phone app: see `mobile/README.md`. Set `EXPO_PUBLIC_API_URL` to the website's address.
7. To deploy on Vercel, add the same variables from `.env` under Project → Settings → Environment Variables.

**The first main admin:** sign up on the website or in the app, then run
`npm run db:make-admin -- you@example.com "ሙሉ ስም"`. From then on, roles are managed in the app.

### Run it on your computer and phone (same Wi-Fi)
1. `npm run build`, then `npx next start -H 0.0.0.0 -p 3000`. The site is at
   `http://<your-computer's-IP>:3000` (find the IP with `ipconfig`). Allow Node.js through
   Windows Firewall when asked, or phones can't reach it.
2. Build an Android app that talks to it:
   ```bash
   cd mobile
   EXPO_PUBLIC_API_URL=http://<your-computer's-IP>:3000 npx expo prebuild --platform android --clean
   cd android && ./gradlew assembleRelease
   ```
   The APK is `mobile/android/app/build/outputs/apk/release/app-release.apk`. Copy it to the
   phone and install it. The address is built into the app, so rebuild if the IP changes.
   For a real release, deploy the website (for example to Vercel) and build with that
   https address instead. Or build in Expo's cloud (no Android tools needed): in `mobile`, run
   `npx eas-cli login`, then `npx eas-cli build -p android --profile preview`. The API address
   for that build is set in `mobile/eas.json` (`preview.env.EXPO_PUBLIC_API_URL`).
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
```
Then:
```bash
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54330/postgres npx prisma migrate deploy
node --env-file=.env.local scripts/seed-local.mjs --reset   # test accounts are listed in this file
npm run dev
node scripts/api-test.local.mjs                             # 67 permission checks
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
- Notifications only reach members who have the app; members added by an admin
  without an account are not notified.
- Chat checks for new messages every 4 seconds rather than updating instantly.
- Members added by an admin have no app account. If such a person later signs up
  themselves, they appear twice and an admin should delete the older entry.
- Signing up does not verify the email address. An admin's approval is the check.
- Without `RESEND_API_KEY`, "forgot password" cannot send an email.
- Phone push notifications need an EAS project id (`npx eas-cli init`) and a real build,
  not Expo Go.
