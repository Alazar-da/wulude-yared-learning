import { useEffect, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { signedUrl, MEDIA_BUCKET } from '../lib/supabase';
import { getOfflineUri, saveOffline, isAudioPath, isImagePath, fileExt } from '../lib/files';
import { C } from '../lib/theme';
import { useNetwork } from './OfflineBanner';

function fmtSec(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const r = Math.floor(sec % 60);
  return `${m}:${String(r).padStart(2, '0')}`;
}

// ፋይሉን አውርዶ በስልኩ የ"Share/Save" መስኮት ያቀርባል (አባሉ ወደ ፈለገው ቦታ ያስቀምጣል)
export async function downloadAndShare(url, name) {
  if (Platform.OS === 'web') {
    window.open(url, '_blank');
    return;
  }
  const target = new File(Paths.cache, name.replace(/[^\w.\-]+/g, '_'));
  if (target.exists) target.delete();
  const out = await File.downloadFileAsync(url, target);
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(out.uri);
}

function AudioBox({ source, allowDownload, path, title, offlineSaved, onSaved, remoteUrl }) {
  const player = useAudioPlayer(source, { updateInterval: 500 });
  const st = useAudioPlayerStatus(player);
  const [speed, setSpeed] = useState(1);
  const [saving, setSaving] = useState(false);
  const [barW, setBarW] = useState(1);

  const duration = st.duration || 0;
  const current = st.currentTime || 0;

  function toggle() {
    if (st.playing) player.pause();
    else {
      if (duration && current >= duration - 0.3) player.seekTo(0);
      player.play();
    }
  }
  function skip(d) {
    player.seekTo(Math.max(0, Math.min(duration || 99999, current + d)));
  }
  function cycleSpeed() {
    const speeds = [1, 1.25, 1.5, 2];
    const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
    setSpeed(next);
    player.setPlaybackRate(next);
  }
  async function handleSaveOffline() {
    if (!remoteUrl || saving) return;
    setSaving(true);
    try {
      await saveOffline(path, remoteUrl);
      onSaved();
    } catch {
      // ignore
    } finally {
      setSaving(false);
    }
  }

  const pct = duration ? Math.min(1, current / duration) : 0;

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <SmallBtn label="-5s" onPress={() => skip(-5)} />
        <Pressable onPress={toggle} style={{ flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: C.navy, alignItems: 'center' }}>
          <Text style={{ color: C.gold, fontWeight: '700', fontSize: 13 }}>{st.playing ? '⏸️ አቁም' : '▶️ አጫውት'}</Text>
        </Pressable>
        <SmallBtn label="+5s" onPress={() => skip(5)} />
        <SmallBtn label={`${speed}x`} onPress={cycleSpeed} gold />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ fontSize: 11, color: C.slate600 }}>{fmtSec(current)}</Text>
        <Pressable
          style={{ flex: 1, height: 18, justifyContent: 'center' }}
          onLayout={(e) => setBarW(e.nativeEvent.layout.width || 1)}
          onPress={(e) => duration && player.seekTo((e.nativeEvent.locationX / barW) * duration)}
        >
          <View style={{ height: 5, borderRadius: 3, backgroundColor: C.slate300 }}>
            <View style={{ width: `${pct * 100}%`, height: 5, borderRadius: 3, backgroundColor: C.navy }} />
          </View>
        </Pressable>
        <Text style={{ fontSize: 11, color: C.slate600 }}>{fmtSec(duration)}</Text>
      </View>

      {allowDownload ? (
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {Platform.OS !== 'web' && (
            <Pressable
              onPress={handleSaveOffline}
              disabled={saving || offlineSaved}
              style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: C.green, opacity: saving || offlineSaved ? 0.75 : 1 }}
            >
              <Text style={{ color: C.white, fontSize: 11, fontWeight: '700' }}>
                {offlineSaved ? '✅ Offline ተቀምጧል' : saving ? 'በማስቀመጥ ላይ...' : '⬇️ Offline አስቀምጥ'}
              </Text>
            </Pressable>
          )}
          {!!remoteUrl && (
            <Pressable
              onPress={() => downloadAndShare(remoteUrl, `${title || 'lesson'}.${fileExt(path)}`).catch(() => {})}
              style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: C.slate300, backgroundColor: C.white }}
            >
              <Text style={{ color: C.slate700, fontSize: 11, fontWeight: '600' }}>ፋይል አውርድ</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <Text style={{ fontSize: 11, color: C.slate500 }}>🔒 በመተግበሪያው ውስጥ ብቻ የሚደመጥ</Text>
      )}
    </View>
  );
}

function SmallBtn({ label, onPress, gold }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: gold ? C.gold : C.slate300,
        backgroundColor: gold ? C.goldSoft : C.white,
      }}
    >
      <Text style={{ fontSize: 12, fontWeight: '700', color: C.navy }}>{label}</Text>
    </Pressable>
  );
}

export default function MediaView({ path, coverPath = null, kind = '', title = '', allowDownload = false, bucket = MEDIA_BUCKET }) {
  const { online } = useNetwork();
  const isAudio = kind === 'audio' || kind === 'podcast' || isAudioPath(path || '');
  const isImage = !isAudio && (kind === 'photo' || kind === 'poster' || isImagePath(path || ''));

  // ከ 'media' ውጪ ያሉ ፋይሎች በ bucket ስም ተለይተው offline ይቀመጣሉ
  const offKey = bucket === MEDIA_BUCKET ? path : path && `${bucket}/${path}`;
  const [offlineUri, setOfflineUri] = useState(() => (isAudio ? getOfflineUri(offKey) : null));
  const [url, setUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState('');

  useEffect(() => {
    let active = true;
    if (!path || !online) return;
    signedUrl(path, 3600, bucket).then((u) => active && setUrl(u));
    return () => {
      active = false;
    };
  }, [path, online, bucket]);

  useEffect(() => {
    let active = true;
    if (!coverPath || !online) return;
    signedUrl(coverPath, 3600, bucket).then((u) => active && setCoverUrl(u));
    return () => {
      active = false;
    };
  }, [coverPath, online, bucket]);

  if (!path && !coverPath) return null;

  if (isAudio) {
    const source = offlineUri || url;
    return (
      <View style={{ borderRadius: 12, borderWidth: 1, borderColor: 'rgba(212,175,55,0.5)', backgroundColor: 'rgba(15,32,66,0.05)', padding: 12, gap: 10 }}>
        {!!coverUrl && (
          <Image source={{ uri: coverUrl }} style={{ width: '100%', height: 200, borderRadius: 10 }} contentFit="cover" />
        )}
        {source ? (
          <AudioBox
            source={source}
            remoteUrl={url}
            path={offKey}
            title={title}
            allowDownload={allowDownload}
            offlineSaved={!!offlineUri}
            onSaved={() => setOfflineUri(getOfflineUri(offKey))}
          />
        ) : (
          <Text style={{ fontSize: 12, color: C.slate500, textAlign: 'center', paddingVertical: 6 }}>
            📡 ድምፁን ለመስማት ኢንተርኔት ያስፈልጋል (አንዴ Offline ካስቀመጡት ያለ ኢንተርኔት ይሰራል)
          </Text>
        )}
      </View>
    );
  }

  if (isImage) {
    if (!url) return null;
    return (
      <View style={{ gap: 6 }}>
        <Image source={{ uri: url }} style={{ width: '100%', aspectRatio: 4 / 3, maxHeight: 380, borderRadius: 12 }} contentFit="cover" />
        {allowDownload && (
          <Pressable onPress={() => downloadAndShare(url, `${title || 'image'}.jpg`).catch(() => {})}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: C.navy, textDecorationLine: 'underline' }}>⬇️ ፎቶውን አውርድ</Text>
          </Pressable>
        )}
      </View>
    );
  }

  if (!url) return null;
  return (
    <Pressable
      onPress={() => WebBrowser.openBrowserAsync(url)}
      style={{ alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, backgroundColor: C.slate100, borderWidth: 1, borderColor: C.slate300 }}
    >
      <Text style={{ color: C.navy, fontSize: 12, fontWeight: '600' }}>📎 ፋይል ክፈት</Text>
    </Pressable>
  );
}
