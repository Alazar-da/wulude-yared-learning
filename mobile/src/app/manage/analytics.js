import { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { formatEthiopianDate } from '../../lib/ethiopianDate';
import { C } from '../../lib/theme';
import { Card, H, Loading, PageHeader, Screen } from '../../components/ui';
import StaffGuard from '../../components/StaffGuard';

function countBy(items, getKey) {
  const map = {};
  items.forEach((it) => {
    const raw = getKey(it);
    const k = raw && String(raw).trim() ? String(raw).trim() : 'አልተገለጸም';
    map[k] = (map[k] || 0) + 1;
  });
  return Object.entries(map).sort((a, b) => b[1] - a[1]);
}

function Stat({ value, label, dark, tone }) {
  const bg = dark ? C.navy : tone === 'green' ? C.greenBg : tone === 'amber' ? C.amberBg : C.white;
  const fg = dark ? C.gold : tone === 'green' ? C.greenText : tone === 'amber' ? C.amberText : C.navy;
  return (
    <View style={{ width: '48%', borderRadius: 16, padding: 14, backgroundColor: bg, borderWidth: dark ? 0 : 1, borderColor: tone ? (tone === 'green' ? C.greenBorder : '#fde68a') : C.slate200 }}>
      <Text style={{ fontSize: 22, fontWeight: '800', color: fg }}>{value}</Text>
      <Text style={{ fontSize: 11, fontWeight: '600', color: fg }}>{label}</Text>
    </View>
  );
}

// ቀላል አግድም የአሞሌ ገበታ (ቁጥሩ ከአሞሌው ጎን ይታያል)
function Breakdown({ title, rows }) {
  const max = Math.max(1, ...rows.map(([, v]) => v));
  return (
    <Card>
      <H style={{ fontSize: 13 }}>{title}</H>
      {rows.slice(0, 6).map(([k, v]) => (
        <View key={k} style={{ gap: 3 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 12, color: C.slate700, flex: 1 }} numberOfLines={1}>{k}</Text>
            <Text style={{ fontSize: 12, fontWeight: '700', color: C.navy }}>{v}</Text>
          </View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: C.slate100 }}>
            <View style={{ width: `${(v / max) * 100}%`, height: 6, borderRadius: 3, backgroundColor: C.navy }} />
          </View>
        </View>
      ))}
    </Card>
  );
}

function Row({ cells, header }) {
  return (
    <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: C.slate100, paddingVertical: 7 }}>
      {cells.map((c, i) => (
        <Text key={i} style={{ width: i === 0 ? 140 : 110, fontSize: 12, paddingRight: 8, color: header ? C.slate500 : i === 0 ? C.navy : C.slate700, fontWeight: i === 0 && !header ? '600' : '400' }} numberOfLines={2}>
          {c}
        </Text>
      ))}
    </View>
  );
}

function Analytics() {
  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [quizMap, setQuizMap] = useState({});
  const [counts, setCounts] = useState({ posts: 0, quizzes: 0, attempts: 0, questions: 0, chats: 0, views: 0 });

  useEffect(() => {
    (async () => {
      try {
        const [mRes, pRes, qRes, aRes, qaRes, cRes, vRes] = await Promise.all([
          supabase.from('members').select('*').order('created_at', { ascending: false }),
          supabase.from('posts').select('id', { count: 'exact', head: true }),
          supabase.from('quizzes').select('id, title'),
          supabase.from('quiz_attempts').select('*').order('created_at', { ascending: false }).limit(30),
          supabase.from('questions').select('id', { count: 'exact', head: true }),
          supabase.from('chat_messages').select('id', { count: 'exact', head: true }),
          supabase.from('post_views').select('post_id', { count: 'exact', head: true }),
        ]);
        setMembers(mRes.data || []);
        setAttempts(aRes.data || []);
        const qm = {};
        (qRes.data || []).forEach((q) => {
          qm[q.id] = q.title;
        });
        setQuizMap(qm);
        setCounts({
          posts: pRes.count || 0,
          quizzes: (qRes.data || []).length,
          attempts: (aRes.data || []).length,
          questions: qaRes.count || 0,
          chats: cRes.count || 0,
          views: vRes.count || 0,
        });
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const byId = useMemo(() => Object.fromEntries(members.map((m) => [m.id, m])), [members]);
  const isWorker = (m) => m.status_type === 'worker' || m.employed;
  const work = useMemo(() => countBy(members.filter(isWorker), (m) => m.work_field), [members]);
  const talents = useMemo(() => countBy(members, (m) => m.talent || m.interests), [members]);
  const abinet = useMemo(() => countBy(members, (m) => m.abinet_school), [members]);

  if (loading) return <Screen><Loading label="መረጃ በመሰብሰብ ላይ..." /></Screen>;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Stat dark value={members.length} label="ጠቅላላ አባላት" />
        <Stat tone="green" value={members.filter((m) => m.status === 'approved').length} label="የጸደቁ" />
        <Stat tone="amber" value={members.filter((m) => m.status === 'pending').length} label="ማጽደቂያ የሚጠብቁ" />
        <Stat value={members.filter((m) => m.is_ordained).length} label="ዲቁና / ክህነት" />
        <Stat value={members.filter((m) => !isWorker(m)).length} label="🎓 ተማሪዎች" />
        <Stat value={members.filter(isWorker).length} label="💼 ሠራተኞች" />
        <Stat value={members.filter((m) => (m.age ?? 0) >= 18).length} label="🪪 18+ ዓመት" />
        <Stat value={members.filter((m) => m.is_sunday_school).length} label="⛪ ሰንበት ተማሪ" />
      </View>

      <Card>
        <H>📊 የመተግበሪያ እንቅስቃሴ</H>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {[
            [counts.posts, 'ልጥፎች'],
            [counts.views, 'እይታዎች'],
            [counts.quizzes, 'ፈተናዎች'],
            [counts.attempts, 'የተፈተኑ'],
            [counts.questions, 'ጥያቄዎች'],
            [counts.chats, 'መወያያዎች'],
          ].map(([v, l]) => (
            <View key={l} style={{ width: '31%', padding: 8, borderRadius: 12, backgroundColor: C.slate50, alignItems: 'center' }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: C.navy }}>{v}</Text>
              <Text style={{ fontSize: 11, color: C.slate600 }}>{l}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Breakdown title="💼 የሥራ ዘርፎች" rows={work} />
      <Breakdown title="✨ ልዩ ተሰጥኦዎች" rows={talents} />
      <Breakdown title="📖 4ቱ የአብነት ቤቶች" rows={abinet} />

      <Card>
        <H>📝 ፈተና የሰሩ አባላት ({attempts.length})</H>
        {attempts.length === 0 ? (
          <Text style={{ fontSize: 12, color: C.slate500 }}>ገና ፈተና የሰራ አባል የለም።</Text>
        ) : (
          <ScrollView horizontal>
            <View>
              <Row header cells={['አባል', 'ፈተና', 'ውጤት', 'ቀን']} />
              {attempts.map((a) => (
                <Row
                  key={a.id}
                  cells={[byId[a.member_id]?.full_name || 'አባል', quizMap[a.quiz_id] || `ፈተና #${a.quiz_id}`, `${a.score} / ${a.total}`, formatEthiopianDate(a.created_at, false)]}
                />
              ))}
            </View>
          </ScrollView>
        )}
      </Card>

      <Card>
        <H>👥 የአባላት ዝርዝር (ማን ምን አስገብቷል)</H>
        <ScrollView horizontal>
          <View>
            <Row header cells={['ሙሉ ስም', 'ሁኔታ', 'ዘርፍ / ክፍል', 'ተሰጥኦ']} />
            {members.slice(0, 25).map((m) => (
              <Row
                key={m.id}
                cells={[
                  m.full_name,
                  m.status === 'approved' ? '✅' : m.status === 'pending' ? '⏳' : '🚫',
                  isWorker(m) ? m.work_field || 'ሠራተኛ' : m.school_level || 'ተማሪ',
                  m.talent || m.interests || '—',
                ]}
              />
            ))}
          </View>
        </ScrollView>
      </Card>
    </Screen>
  );
}

export default function AdminAnalyticsScreen() {
  return (
    <View style={{ flex: 1 }}>
      <PageHeader title="የማኅበሩ ትንታኔ (Analytics)" subtitle="የአባላት ስብጥር፣ የፈተና ተሳትፎ እና እንቅስቃሴ" fallbackHref="/admin" />
      <StaffGuard>
        <Analytics />
      </StaffGuard>
    </View>
  );
}
