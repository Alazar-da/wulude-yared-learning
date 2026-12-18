import Constants from 'expo-constants';

// Which of the two apps this is (see app.config.js)
export const IS_ADMIN_APP = Constants.expoConfig?.extra?.variant === 'admin';
