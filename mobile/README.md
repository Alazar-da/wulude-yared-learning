# Wlude Yared (ውሉደ ያሬድ ዘ-ጃቴ) — React Native app

This is the native mobile version of the app, built with **Expo SDK 58 + Expo Router**.
It replaces the Capacitor wrapper (which only loaded the Vercel website inside a WebView).
The Next.js web app in the parent folder is unchanged and keeps working; both use the same Supabase project.

## Run it

```bash
cd mobile
npm install
cp .env.example .env          # fill in the same Supabase URL + anon key as the web app
npx expo start                # then press "a" for Android, or scan with a dev build
```

Because the app uses native modules (audio recording, notifications, file system), use a
**development build** rather than Expo Go for full testing:

```bash
npx expo run:android          # local, needs Android Studio
# or in the cloud:
npx eas-cli@latest build --profile development --platform android
```

Build an installable APK for members:

```bash
npx eas-cli@latest build --profile preview --platform android
```

## One-time Supabase setting

For e-mail confirmation, password reset and Google sign-in to return to the app, add this
redirect URL in **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**:

```
wuludeyared://**
```

## Database files (run once, in order, in the Supabase SQL Editor)

1. `../db_fixes_2026_12.sql`: server-side quiz grading, the staff role, the admin member list.
2. `../features_2026_12.sql`: zema library, e-library, announcements, notifications and push.
   It also creates two private storage buckets: `zema` (hymn audio and notation) and
   `library` (books, audio, video, documents), each limited to 50 MB per file.

3. `../members_gatherings_2026_12.sql`: gatherings, attendance and member create/edit/delete.

## Test locally without touching the real database

Docker Desktop must be running. From the repository root:

```
npx supabase start      # first time downloads the images; applies supabase/migrations + seed.sql
npx supabase db reset   # wipe and re-seed the local database
npx supabase stop
```

Then create `mobile/.env.local` with `EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321` and the
`ANON_KEY` that `npx supabase status` prints, and run `npm run web` (or `npm start`).
The test accounts are listed at the top of `supabase/seed.sql`.
`supabase/migrations` holds copies of the SQL files above plus two `local_reconstruct`
files that rebuild tables production already has; do not run those two on production.

## Push notifications

Push needs an EAS project id, so run `npx eas-cli@latest init` once (it writes the id into
`app.json`). Android push does not work in Expo Go; use a development or preview build.
New notifications are sent from the database through the `pg_net` extension, so no
server or Edge Function is needed.

## Where things are

| Old web file (Next.js)            | New React Native file                 |
|-----------------------------------|---------------------------------------|
| `app/page.js` (Home)              | `src/app/(tabs)/index.js`             |
| `app/chat/page.js`                | `src/app/(tabs)/chat.js`              |
| `app/quizzes/page.js`             | `src/app/(tabs)/quizzes.js`           |
| `app/questions/page.js`           | `src/app/(tabs)/questions.js`         |
| `app/profile/page.js`             | `src/app/(tabs)/profile.js`           |
| `app/admin/page.js`               | `src/app/(tabs)/admin.js`             |
| `app/admin/{posts,members,quizzes,analytics}` | `src/app/manage/*.js`     |
| `app/schedule`, `login`, `register`, `pending`, `reset-password` | `src/app/*.js` |
| `app/auth/callback/route.js`      | `src/app/auth/callback.js` (deep link) |
| `components/BottomNav.js`         | `src/app/(tabs)/_layout.js` (native tabs) |
| `components/MediaView.js`, `PostFeed.js` | `src/components/` (expo-audio, expo-image) |
| `lib/offlineCache.js`             | `src/lib/offlineCache.js` (SQLite-backed localStorage) |
| `public/sw.js` + Cache API audio  | `src/lib/files.js` (audio saved to the phone's storage) |
| `lib/alarms.js` (Capacitor)       | `src/lib/alarms.js` (expo-notifications, weekly) |
| `lib/ethiopianDate.js`            | `src/lib/ethiopianDate.js` (same file) |
