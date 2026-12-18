import { ActivityIndicator, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { C } from '../lib/theme';

export const LOGO = require('../../assets/brand/icon-round.jpg');
const BADGE = require('../../assets/splash-icon.png');

export function Logo({ size = 80, style }) {
  return (
    <Image
      source={LOGO}
      style={[{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: C.gold, backgroundColor: C.white }, style]}
      contentFit="cover"
    />
  );
}

export default function Splash() {
  return (
    <View style={{ flex: 1, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
      <Image source={BADGE} style={{ width: 160, height: 160 }} contentFit="contain" />
      <ActivityIndicator color={C.gold} />
    </View>
  );
}
