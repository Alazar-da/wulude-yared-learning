import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import { supabase, signedUrl } from '../lib/supabase';
import { saveCache } from '../lib/offlineCache';
import { formatEthiopianDate } from '../lib/ethiopianDate';
import { C } from '../lib/theme';
import { Badge, Card } from './ui';

export const PRIORITY = {
  urgent: { label: '🚨 አስቸኳይ', bg: C.redBg, fg: C.redText, border: '#f87171' },
  important: { label: '⚠️ አስፈላጊ', bg: C.amberBg, fg: C.amberText, border: C.amberBorder },
  normal: { label: '📢 ማስታወቂያ', bg: C.goldSoft, fg: C.navy, border: 'rgba(212,175,55,0.5)' },
};

// የተሰኩ (pinned) መጀመሪያ፣ ከዚያ በቀን ቅደም ተከተል
export function sortAnnouncements(list) {
  return [...list].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || new Date(b.created_at) - new Date(a.created_at));
}

export async function fetchAnnouncements() {
  const { data, error } = await supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(60);
  if (error || !data) return null;
  const now = Date.now();
  const list = sortAnnouncements(data.filter((a) => !a.expires_at || new Date(a.expires_at).getTime() > now));
  saveCache('announcements', list);
  return list;
}

function AnnImage({ path }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    signedUrl(path).then(setUrl);
  }, [path]);
  if (!url) return null;
  return <Image source={{ uri: url }} style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 10 }} contentFit="cover" />;
}

export function AnnouncementCard({ a, compact = false }) {
  const p = PRIORITY[a.priority] || PRIORITY.normal;
  return (
    <Card style={{ borderWidth: 2, borderColor: p.border }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <Badge bg={p.bg} fg={p.fg}>{p.label}</Badge>
        {a.pinned && <Badge bg={C.navy} fg={C.gold}>📌 የተሰካ</Badge>}
        <Text style={{ fontSize: 11, color: C.slate500, marginLeft: 'auto' }}>{formatEthiopianDate(a.created_at, false)}</Text>
      </View>
      <Text style={{ fontSize: 16, fontWeight: '800', color: C.navy }}>{a.title}</Text>
      {!!a.body && (
        <Text style={{ fontSize: 14, color: C.text, lineHeight: 22 }} numberOfLines={compact ? 3 : undefined}>
          {a.body}
        </Text>
      )}
      {!compact && !!a.image_path && <AnnImage path={a.image_path} />}
      {!compact && !!a.expires_at && (
        <Text style={{ fontSize: 11, color: C.slate500 }}>⏳ እስከ {formatEthiopianDate(a.expires_at, false)} ድረስ</Text>
      )}
    </Card>
  );
}
