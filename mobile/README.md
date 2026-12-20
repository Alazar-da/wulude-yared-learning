# Wulude Yared (ውሉደ ያሬድ ዘ-ጃቴ) — phone apps

This is the native mobile version of the app, built with **Expo SDK 58 + Expo Router**.
It replaces the Capacitor wrapper (which only loaded the Vercel website inside a WebView).
The app talks to the API in the Next.js website (parent folder, `app/api`), which stores
data in Prisma Postgres and files in Cloudflare R2. Setup of the server is in `../README.md`.

## Run## Two apps from this folder

| | Member app | Admin app |
|---|---|---|
| Name | Wulude Yared | Wulude Yared Admin |
| Android package | `org.zejate.wuludeyared` | `org.zejate.wuludeyared.admin` |
| Sign-in | none | username + password from the server's `.env` |
| Start with Expo Go | `npm start` | `npm run start:admin` |
| Build an APK | `npx eas-cli build -p android --profile member` | `npx eas-cli build -p android --profile admin` |

`app.config.js` picks the variant from `APP_VARIANT`; screens check `IS_ADMIN_APP` from
`src/lib/variant.js`.

## Run it

```bash
cd mobile
npm install
# the website's address (the live site, or http://<your-computer's-IP>:3000 for a local one):
echo EXPO_PUBLIC_API_URL=https://wulude-yared-learning.vercel.app > .env.local
npm start            # member app;  npm run start:admin for the admin app
```

For APK builds the address comes from `eas.json` (`env.EXPO_PUBLIC_API_URL` in each
profile), because `.env.local` is not uploaded to Expo. If the app says it cannot reach the
server, check that address, that the website is running, and that the phone is on the
same Wi-Fi.

ib/apiClient.js` is a copy of the website's `lib/apiClient.js`. Change both together.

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
| `app/schedule`, `login`        | `src/app/*.js` (login is the admin app's) |
| `components/BottomNav.js`         | `src/app/(tabs)/_layout.js` (native tabs) |
| `components/MediaView.js`, `PostFeed.js` | `src/components/` (expo-audio, expo-image) |
| `lib/offlineCache.js`             | `src/lib/offlineCache.js` (SQLite-backed localStorage) |
| `public/sw.js` + Cache API audio  | `src/lib/files.js` (audio saved to the phone's storage) |
| `lib/alarms.js` (Capacitor)       | `src/lib/alarms.js` (expo-notifications, weekly) |
| `lib/ethiopianDate.js`            | `src/lib/ethiopianDate.js` (same file) |
