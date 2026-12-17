import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { supabase, signedUrl } from '../lib/supabase';
import { formatEthiopianDate } from '../lib/ethiopianDate';
import { C } from '../lib/theme';
import MediaView from './MediaView';
import { Card, Chip, Empty, confirmAsync } from './ui';
import { useNetwork } from './OfflineBanner';

function PosterSlide({ post, width }) {
  const { online } = useNetwork();
  const [img, setImg] = useState('');
  useEffect(() => {
    let active = true;
    const p = post.cover_path || post.file_path;
    if (!p || !online) return;
    signedUrl(p).then((u) => active && setImg(u));
    return () => {
      active = false;
    };
  }, [post.cover_path, post.file_path, online]);

  return (
    <View style={{ width, height: 176, borderRadius: 16, overflow: 'hidden', backgroundColor: C.navy, borderWidth: 2, borderColor: 'rgba(212,175,55,0.7)', justifyContent: 'flex-end' }}>
      {!!img && <Image source={{ uri: img }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" />}
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.35)' }} />
      <View style={{ padding: 14, gap: 3 }}>
        <View style={{ alignSelf: 'flex-start', backgroundColor: C.gold, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 }}>
          <Text style={{ color: C.navy, fontSize: 10, fontWeight: '700' }}>📢 ፖስተር / ማስታወቂያ</Text>
        </View>
        <Text style={{ color: C.white, fontSize: 14, fontWeight: '700' }} numberOfLines={1}>{post.title}</Text>
        {!!post.body && <Text style={{ color: C.slate200, fontSize: 11 }} numberOfLines={2}>{post.body}</Text>}
      </View>
    </View>
  );
}

function kindLabel(kind) {
  if (kind === 'audio' || kind === 'podcast') return '🎧 የድምፅ ትምህርት';
  if (kind === 'poster' || kind === 'announcement') return '📢 ፖስተር';
  if (kind === 'photo') return '🖼️ ፎቶ';
  return '📝 ጽሑፍ';
}

export default function PostFeed({ posts = [], isStaff = false, onDeleted }) {
  const [filter, setFilter] = useState('all');
  const [slide, setSlide] = useState(0);
  const [width, setWidth] = useState(0);
  const listRef = useRef(null);

  const posters = useMemo(() => posts.filter((p) => p.kind === 'poster' || p.kind === 'announcement'), [posts]);

  // በየ4 ሰከንዱ ራሱ የሚዞር ፖስተር
  useEffect(() => {
    if (posters.length <= 1 || !width) return;
    const t = setInterval(() => {
      setSlide((prev) => {
        const next = (prev + 1) % posters.length;
        listRef.current?.scrollToOffset({ offset: next * width, animated: true });
        return next;
      });
    }, 4000);
    return () => clearInterval(t);
  }, [posters.length, width]);

  const feed = useMemo(() => {
    if (filter === 'all') return posts;
    if (filter === 'audio') return posts.filter((p) => p.kind === 'audio' || p.kind === 'podcast');
    return posts.filter((p) => p.kind === filter);
  }, [posts, filter]);

  async function handleDelete(id) {
    if (!(await confirmAsync('ይህን ፖስት ማጥፋት ይፈልጋሉ?', 'አጥፋ'))) return;
    const { error } = await supabase.from('posts').delete().eq('id', id);
    if (!error && onDeleted) onDeleted(id);
  }

  return (
    <View style={{ gap: 14 }}>
      {posters.length > 0 ? (
        <View style={{ gap: 8 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {!!width && (
            <FlatList
              ref={listRef}
              data={posters}
              keyExtractor={(p) => String(p.id)}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => setSlide(Math.round(e.nativeEvent.contentOffset.x / width))}
              renderItem={({ item }) => <PosterSlide post={item} width={width} />}
              getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            />
          )}
          {posters.length > 1 && (
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
              {posters.map((p, i) => (
                <Pressable
                  key={p.id}
                  onPress={() => {
                    setSlide(i);
                    listRef.current?.scrollToOffset({ offset: i * width, animated: true });
                  }}
                  style={{ height: 6, width: i === slide ? 20 : 6, borderRadius: 3, backgroundColor: i === slide ? C.navy : C.slate300 }}
                />
              ))}
            </View>
          )}
        </View>
      ) : (
        <View style={{ borderRadius: 16, backgroundColor: C.navy, borderWidth: 2, borderColor: 'rgba(212,175,55,0.6)', padding: 16, gap: 4 }}>
          <View style={{ alignSelf: 'flex-start', backgroundColor: C.gold, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 }}>
            <Text style={{ color: C.navy, fontSize: 10, fontWeight: '700' }}>✨ ውሉደ ያሬድ ዘ-ጃቴ</Text>
          </View>
          <Text style={{ color: C.gold, fontSize: 14, fontWeight: '700' }}>የማኅበሩ ልዩ ፖስተሮች እና ማስታወቂያዎች</Text>
          <Text style={{ color: C.slate200, fontSize: 12 }}>አዲስ ፖስተር ሲለቀቅ እዚህ ላይ ራሱ እየተቀያየረ ይታያል።</Text>
        </View>
      )}

      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={[
          { key: 'all', label: 'ሁሉም' },
          { key: 'audio', label: '🎧 የድምፅ ትምህርት' },
          { key: 'photo', label: '🖼️ ፎቶ' },
          { key: 'text', label: '📝 ጽሑፍ' },
        ]}
        keyExtractor={(t) => t.key}
        contentContainerStyle={{ gap: 8 }}
        renderItem={({ item }) => <Chip label={item.label} active={filter === item.key} onPress={() => setFilter(item.key)} />}
      />

      {feed.length === 0 ? (
        <Empty>ምንም ልጥፍ የለም።</Empty>
      ) : (
        feed.map((post) => (
          <Card key={post.id} gold>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <View style={{ flex: 1, gap: 3 }}>
                <View style={{ alignSelf: 'flex-start', backgroundColor: 'rgba(212,175,55,0.25)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: C.navy }}>{kindLabel(post.kind)}</Text>
                </View>
                <Text style={{ fontSize: 16, fontWeight: '700', color: C.navy }}>{post.title}</Text>
                <Text style={{ fontSize: 11, color: C.slate400 }}>{formatEthiopianDate(post.created_at, false)}</Text>
              </View>
              {isStaff && (
                <Pressable onPress={() => handleDelete(post.id)}>
                  <Text style={{ fontSize: 12, color: C.red, fontWeight: '600' }}>🗑️ አጥፋ</Text>
                </Pressable>
              )}
            </View>
            {!!post.body && <Text style={{ fontSize: 14, color: C.slate700, lineHeight: 21 }}>{post.body}</Text>}
            {!!(post.file_path || post.cover_path) && (
              <MediaView
                path={post.file_path}
                coverPath={post.cover_path}
                kind={post.kind}
                title={post.title}
                allowDownload={!!post.allow_download}
              />
            )}
          </Card>
        ))
      )}
    </View>
  );
}
