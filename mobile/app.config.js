// EXPO_PUBLIC_API_URL is the website's address; it comes from mobile/.env.local when you
// run `npx expo start`, and from eas.json when Expo builds the APK. It is also stored in
// extra.apiUrl so a build always knows it.
module.exports = ({ config }) => ({
  ...config,
  extra: { ...config.extra, apiUrl: process.env.EXPO_PUBLIC_API_URL || '' },
});
