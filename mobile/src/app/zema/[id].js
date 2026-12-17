import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase, signedUrl, isStaffRole, ZEMA_BUCKET } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { loadCache } from '../../lib/offlineCache';
import { isImagePath } from '../../lib/files';
import { ZEMA_CATEGORIES, ZEMA_MODES, labelOf, getFavorites, toggleFavorite, openDocument } from '../../lib/library';
import { C } from '../../lib/theme';
import { Badge, Card, Empty, Loading, PageHeader, Screen } from '../../components/ui';
import MediaView from '../../components/MediaView';
import { useNetwork } from '../../components/OfflineBanner';

const SIZE_KEY = 'wy_lyrics_size';

function Notation({ path }) {
  const { online } = useNetwork();
  const [url, setUrl] = useState('');
  const [err, setErr] = useState('');
  const isImg = isImagePath(path);

  useEffect(() => {
    if (isImg && online) signedUrl(path, 3600, ZEMA_BUCKET).then(setUrl);
  }, [path, isImg, online]);

  return (
    <Card>
      <Text style={{ fontSize: 13, fontWeight: '700', color: C.navy }}>🎼 የዜማ ምልክት (ምልክት ያለው ጽሑፍ)</Text>
      {isImg && !!url && (
        <Pressable onPress={() => openDocument(ZEMA_BUCKET, path, 'image/jpeg').catch((e) => setErr(e.message))}>
          <Image source={{ uri: url }} style={{ width: '100%', height: 420, borderRadius: 10, backgroundColor: C.slate50 }} contentFit="contain" />
          <Text style={{ fontSize: 11, color: C.slate500, textAlign: 'center', marginTop: 4 }}>ለማጉላት ምስሉን ይንኩ</Text>
        </Pressable>
      )}
      {!isImg && (
        <Pressable
          onPress={() => openDocument(ZEMA_BUCKET, path, 'application/pdf').catch((e) => setErr(e.message))}
          style={{ alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, backgroundColor: C.navy }}
        >
          <Text style={{ color: C.gold, fontWeight: '700', fontSize: 13 }}>📄 የምልክት PDF ክፈት</Text>
        </Pressable>
      )}
      {!!err && <Text style={{ fontSize: 12, color: C.redText }}>{err}</Text>}
    </Card>
  );
}

export default function ZemaDetail() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { member } = useAuth();
  const { online } = useNetwork();
  const zid = Number(id);
  const [z, setZ] = useState(() => loadCache('zema_list', []).find((x) => x.id === zid) || null);
  const [loading, setLoading] = useState(!z);
  const [fav, setFav] = useState(() => getFavorites().includes(zid));
  const [size, setSize] = useState(() => Number(globalThis.localStorage?.getItem(SIZE_KEY)) || 17);

  useEffect(() => {
    if (!online) {
      setLoading(false);
      return;
    }
    supabase
      .from('zema')
      .select('*')
      .eq('id', zid)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setZ(data);
        setLoading(false);
      });
  }, [zid, online]);

  function changeSize(d) {
    const next = Math.max(13, Math.min(30, size + d));
    setSize(next);
    try {
      globalThis.localStorage?.setItem(SIZE_KEY, String(next));
    } catch {
      // ignore
    }
  }

  const isStaff = isStaffRole(member?.role);

  return (
    <View style={{ flex: 1 }}>
      <PageHeader
        title={z?.title || 'ዜማ'}
        subtitle={z ? [labelOf(ZEMA_CATEGORIES, z.category), z.season].filter(Boolean).join(' • ') : ''}
        fallbackHref="/library"
        right={
          z && (
            <Pressable onPress={() => setFav(toggleFavorite(zid).includes(zid))} style={{ padding: 6 }} accessibilityLabel="ወደ የተወደዱ">
              <Text style={{ fontSize: 22, color: C.gold }}>{fav ? '⭐' : '☆'}</Text>
            </Pressable>
          )
        }
      />
      <Screen>
        {loading && !z ? (
          <Loading />
        ) : !z ? (
          <Empty>ዜማው አልተገኘም ወይም ሊያዩት አይችሉም።</Empty>
        ) : (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {!!z.category && <Badge>{labelOf(ZEMA_CATEGORIES, z.category)}</Badge>}
              {!!z.mode && <Badge bg={C.navy} fg={C.gold}>ስልት፡ {labelOf(ZEMA_MODES, z.mode)}</Badge>}
              {!!z.season && <Badge bg={C.slate100}>{z.season}</Badge>}
              {!z.published && <Badge bg={C.amberBg} fg={C.amberText}>ያልተለቀቀ (ለአስተዳዳሪ ብቻ)</Badge>}
            </View>

            {!!z.audio_path && (
              <MediaView path={z.audio_path} kind="audio" title={z.title} allowDownload bucket={ZEMA_BUCKET} />
            )}

            {!!z.lyrics && (
              <Card>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: C.navy }}>📜 ግጥም</Text>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {[
                      { l: 'A−', d: -2 },
                      { l: 'A+', d: 2 },
                    ].map((b) => (
                      <Pressable key={b.l} onPress={() => changeSize(b.d)} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: C.slate300 }}>
                        <Text style={{ fontWeight: '700', color: C.navy }}>{b.l}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
                <Text selectable style={{ fontSize: size, lineHeight: size * 1.7, color: C.text }}>{z.lyrics}</Text>
              </Card>
            )}

            {!!z.notation_path && <Notation path={z.notation_path} />}

            {!!z.notes && (
              <Text style={{ fontSize: 13, backgroundColor: 'rgba(212,175,55,0.15)', color: C.navy, padding: 12, borderRadius: 12 }}>💡 {z.notes}</Text>
            )}

            {isStaff && (
              <Pressable onPress={() => router.push(`/manage/zema?edit=${z.id}`)}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: C.navy, textDecorationLine: 'underline' }}>✏️ ይህን ዜማ አስተካክል</Text>
              </Pressable>
            )}
          </>
        )}
      </Screen>
    </View>
  );
}
