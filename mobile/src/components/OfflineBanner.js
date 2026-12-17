import { Text, View } from 'react-native';
import { useNetworkState } from 'expo-network';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../lib/theme';

export function useNetwork() {
  const st = useNetworkState();
  // መጀመሪያ ላይ ሁኔታው ሳይታወቅ (undefined) online እንደሆነ እንገምታለን
  const online = st.isConnected !== false && st.isInternetReachable !== false;
  return { online };
}

export default function OfflineBanner() {
  const { online } = useNetwork();
  const insets = useSafeAreaInsets();
  if (online) return null;
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 64, zIndex: 50, alignItems: 'center' }} pointerEvents="none">
      <View style={{ backgroundColor: '#f59e0b', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, marginHorizontal: 12 }}>
        <Text style={{ color: C.navy, fontSize: 12, fontWeight: '700', textAlign: 'center' }}>
          📡 ከኢንተርኔት ውጪ ነዎት (Offline) — የተቀመጡ መረጃዎችን መጠቀም ይችላሉ
        </Text>
      </View>
    </View>
  );
}
