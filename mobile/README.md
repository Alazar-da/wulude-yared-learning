# Wulude Yared (ውሉደ ያሬድ ዘ-ጃቴ) — React Native app

This is the native mobile version of the app, built with **Expo SDK 58 + Expo Router**.
It replaces the Capacitor wrapper (which only loaded the Vercel website inside a WebView).
The app talks to the API in the Next.js website (parent folder, `app/api`), which stores
data in Prisma Postgres and files in Cloudflare R2. Setup of the server is in `../README.md`.

## Run it

```bash
cd mobile
npm install
cp .env.example .env          # EXPO_PUBLIC_API_URL = the website's address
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

`src/lib/apiClient.js` is a copy of the website's `lib/apiClient.js`. Change both together.

## Push notifications

Push needs an EAS project id, so run `npx eas-cli@latest init` once (it writes the id into
`app.json`). Android push does not work in Expo Go; use a development or preview build.
The website's server sends the pushes through Expo when a notification is created.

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
