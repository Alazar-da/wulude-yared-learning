import { useEffect, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { supabase, signedUrl, LIBRARY_BUCKET } from '../../lib/supabase';
import { loadCache } from '../../lib/offlineCache';
import { formatBytes } from '../../lib/files';
import { kindInfo, openDocument, shareFile, downloadForOffline, getDownloaded, removeDownloaded } from '../../lib/library';
import { formatEthiopianDate } from '../../lib/ethiopianDate';
import { C } from '../../lib/theme';
import { Badge, Button, Card, Empty, Loading, Notice, PageHeader, Screen } from '../../components/ui';
import MediaView from '../../components/MediaView';
import { useNetwork } from '../../components/OfflineBanner';

export default function LibraryItemScreen() {
  const { id } = useLocalSearchParams();
  const { online } = useNetwork();
  const iid = Number(id);
  const [it, setIt] = useState(() => loadCache('library_list', []).find((x) => x.id === iid) || null);
  const [loading, setLoading] = useState(!it);
  const [cover, setCover] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!online) {
      setLoading(false);
      return;
    }
    supabase
      .from('library_items')
      .select('*')
      .eq('id', iid)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setIt(data);
        setLoading(false);
      });
  }, [iid, online]);

  useEffect(() => {
    if (it?.cover_path && online) signedUrl(it.cover_path, 3600, LIBRARY_BUCKET).then(setCover);
    if (it?.file_path) setSaved(!!getDownloaded(LIBRARY_BUCKET, it.file_path));
  }, [it?.cover_path, it?.file_path, online]);

  async function act(name, fn, okMsg) {
    setErr('');
    setMsg('');
    setBusy(name);
    try {
      await fn();
      if (okMsg) setMsg(okMsg);
    } catch (e) {
      setErr(e?.message || 'አልተሳካም። ኢንተርኔትዎን ያረጋግጡ።');
    } finally {
      setBusy('');
      if (it?.file_path) setSaved(!!getDownloaded(LIBRARY_BUCKET, it.file_path));
    }
  }

  const info = kindInfo(it?.kind);
  const isAudio = it?.kind === 'audio' || (it?.mime_type || '').startsWith('audio/');

  return (
    <View style={{ flex: 1 }}>
      <PageHeader title={it?.title || 'ቤተ መጻሕፍት'} subtitle={it?.author || info.label} fallbackHref="/library" />
      <Screen>
        {loading && !it ? (
          <Loading />
        ) : !it ? (
          <Empty>ፋይሉ አልተገኘም ወይም ሊያዩት አይችሉም።</Empty>
        ) : (
          <>
            <Card style={{ flexDirection: 'row', gap: 14 }}>
              {cover ? (
                <Image source={{ uri: cover }} style={{ width: 96, height: 132, borderRadius: 8 }} contentFit="cover" />
              ) : (
                <View style={{ width: 96, height: 132, borderRadius: 8, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontSize: 36 }}>{info.icon}</Text>
                </View>
              )}
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={{ fontSize: 16, fontWeight: '800', color: C.navy }}>{it.title}</Text>
                {!!it.author && <Text style={{ fontSize: 13, color: C.slate600 }}>✍️ {it.author}</Text>}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  <Badge>{info.icon} {info.label}</Badge>
                  {!!it.category && <Badge bg={C.slate100}>{it.category}</Badge>}
                  {!!it.file_size && <Badge bg={C.slate100}>{formatBytes(it.file_size)}</Badge>}
                </View>
                <Text style={{ fontSize: 11, color: C.slate500 }}>{formatEthiopianDate(it.created_at, false)}</Text>
              </View>
            </Card>

            {!!it.description && (
              <Card>
                <Text style={{ fontSize: 14, color: C.text, lineHeight: 22 }}>{it.description}</Text>
              </Card>
            )}

            <Notice msg={msg} err={err} />

            {isAudio ? (
              <MediaView path={it.file_path} kind="audio" title={it.title} allowDownload={it.allow_download} bucket={LIBRARY_BUCKET} />
            ) : (
              <Button
                title={it.kind === 'book' ? '📖 አንብብ' : it.kind === 'video' ? '▶️ ቪዲዮውን ክፈት' : '📂 ፋይሉን ክፈት'}
                loading={busy === 'open'}
                onPress={() => act('open', () => openDocument(LIBRARY_BUCKET, it.file_path, it.mime_type))}
              />
            )}

            {!isAudio && Platform.OS !== 'web' && (
              saved ? (
                <Button
                  variant="light"
                  title="✅ በስልኩ ተቀምጧል — አጥፋ"
                  onPress={() => act('rm', async () => removeDownloaded(LIBRARY_BUCKET, it.file_path), 'ከስልኩ ተወግዷል።')}
                />
              ) : (
                <Button
                  variant="light"
                  title="⬇️ ያለ ኢንተርኔት ለማንበብ አስቀምጥ"
                  loading={busy === 'save'}
                  onPress={() => act('save', () => downloadForOffline(LIBRARY_BUCKET, it.file_path), 'ተቀምጧል! አሁን ያለ ኢንተርኔት መክፈት ይችላሉ።')}
                />
              )
            )}

            {!isAudio && it.allow_download && (
              <Pressable onPress={() => act('share', () => shareFile(LIBRARY_BUCKET, it.file_path, it.title, it.mime_type))}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: C.navy, textDecorationLine: 'underline', textAlign: 'center' }}>
                  {busy === 'share' ? 'በማዘጋጀት ላይ...' : '📤 ፋይሉን አጋራ / ወደ ሌላ ቦታ አስቀምጥ'}
                </Text>
              </Pressable>
            )}
          </>
        )}
      </Screen>
    </View>
  );
}
