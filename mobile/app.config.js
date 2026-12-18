// One codebase, two apps:
//   member app (default)  "Wulude Yared"        — no sign-in, shows the church's content
//   admin app             "Wulude Yared Admin"  — the admin signs in with the username and
//                                                password from the server's .env
// Pick the admin app with APP_VARIANT=admin (eas.json does this for the admin builds,
// and `npm run start:admin` for Expo Go).
// EXPO_PUBLIC_API_URL is the website's address; it comes from mobile/.env.local when you
// run `npx expo start`, and from eas.json when Expo builds the APK.
module.exports = ({ config }) => {
  const admin = process.env.APP_VARIANT === 'admin';
  const apiUrl = process.env.EXPO_PUBLIC_API_URL || '';
  const a = admin ? 'admin-' : '';
  return {
    ...config,
    name: admin ? 'Wulude Yared Admin' : config.name,
    scheme: admin ? 'wuludeyaredadmin' : config.scheme,
    icon: `./assets/${a}icon.png`,
    ios: { ...config.ios, bundleIdentifier: admin ? 'org.zejate.wuludeyared.admin' : config.ios.bundleIdentifier },
    android: {
      ...config.android,
      package: admin ? 'org.zejate.wuludeyared.admin' : config.android.package,
      adaptiveIcon: {
        backgroundColor: '#0F2042',
        foregroundImage: `./assets/${a}android-icon-foreground.png`,
        backgroundImage: `./assets/${a}android-icon-background.png`,
        monochromeImage: `./assets/${a}android-icon-monochrome.png`,
      },
    },
    web: { ...config.web, favicon: `./assets/${a}favicon.png` },
    extra: { ...config.extra, variant: admin ? 'admin' : 'member', apiUrl },
  };
};
