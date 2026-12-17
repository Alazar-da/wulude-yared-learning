import { Pressable, Text, View } from 'react-native';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { C } from '../lib/theme';

function fmt(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
}

// ለቻት የድምፅ መልዕክቶች አጭር ማጫወቻ
export default function AudioMini({ uri, dark = false }) {
  const player = useAudioPlayer(uri);
  const st = useAudioPlayerStatus(player);
  const dur = st.duration || 0;
  const cur = st.currentTime || 0;
  const pct = dur ? Math.min(1, cur / dur) : 0;
  const fg = dark ? C.gold : C.navy;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 190 }}>
      <Pressable
        onPress={() => {
          if (st.playing) player.pause();
          else {
            if (dur && cur >= dur - 0.3) player.seekTo(0);
            player.play();
          }
        }}
        style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: dark ? 'rgba(255,255,255,0.15)' : C.slate100, alignItems: 'center', justifyContent: 'center' }}
      >
        <Text style={{ color: fg, fontSize: 14 }}>{st.playing ? '⏸' : '▶'}</Text>
      </Pressable>
      <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: dark ? 'rgba(255,255,255,0.25)' : C.slate300 }}>
        <View style={{ width: `${pct * 100}%`, height: 4, borderRadius: 2, backgroundColor: fg }} />
      </View>
      <Text style={{ fontSize: 10, color: dark ? C.slate300 : C.slate500 }}>{fmt(st.playing ? cur : dur)}</Text>
    </View>
  );
}
