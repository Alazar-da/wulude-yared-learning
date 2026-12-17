import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { supabase, isStaffRole } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { loadCache, saveCache } from '../../lib/offlineCache';
import { formatEthiopianDate } from '../../lib/ethiopianDate';
import { C } from '../../lib/theme';
import { Button, Card, Empty, Input, Loading, Notice, PageHeader, Screen } from '../../components/ui';
import { useNetwork } from '../../components/OfflineBanner';

export default function QuizzesScreen() {
  const { member: me } = useAuth();
  const { online } = useNetwork();
  const [quizzes, setQuizzes] = useState(() => loadCache('quizzes_list', []));
  const [attempts, setAttempts] = useState(() => loadCache('quiz_attempts_self', []));
  const [selected, setSelected] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [loadingQs, setLoadingQs] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState('');

  const isStaff = isStaffRole(me?.role);
  const canTake = me?.status === 'approved' || isStaff;

  useEffect(() => {
    if (!online || !canTake || !me?.id) return;
    (async () => {
      try {
        const [qRes, aRes] = await Promise.all([
          supabase.from('quizzes').select('*').order('created_at', { ascending: false }),
          supabase.from('quiz_attempts').select('*').eq('member_id', me.id).order('created_at', { ascending: false }),
        ]);
        if (qRes.data) {
          setQuizzes(qRes.data);
          saveCache('quizzes_list', qRes.data);
        }
        if (aRes.data) {
          setAttempts(aRes.data);
          saveCache('quiz_attempts_self', aRes.data);
        }
      } catch {
        // offline
      }
    })();
  }, [online, canTake, me?.id]);

  async function openQuiz(qz) {
    setSelected(qz);
    setAnswers({});
    setResult(null);
    setSubmitErr('');
    const key = `quiz_qs_${qz.id}`;
    const cached = loadCache(key, []);
    setQuestions(cached);
    if (!online) return;
    setLoadingQs(true);
    // ጥያቄዎች ያለ መልስ ከሰርቨሩ ይመጣሉ (መልሶቹ ከማስረከብ በፊት ወደ ስልኩ አይላኩም)
    const { data, error } = await supabase.rpc('get_quiz_questions', { p_quiz_id: String(qz.id) });
    if (!error && Array.isArray(data)) {
      setQuestions(data);
      saveCache(key, data);
    }
    setLoadingQs(false);
  }

  async function submit() {
    if (!selected || questions.length === 0 || submitting) return;
    setSubmitErr('');
    if (!online) return setSubmitErr('መልሶችን ለማስረከብ ኢንተርኔት ያስፈልጋል።');
    setSubmitting(true);
    // ውጤቱ በሰርቨር ይሰላል፤ ትክክለኛ መልሶችና ማብራሪያዎች ከማስረከብ በኋላ ብቻ ይመጣሉ
    const { data, error } = await supabase.rpc('submit_quiz', { p_quiz_id: String(selected.id), p_answers: answers });
    setSubmitting(false);
    if (error) {
      return setSubmitErr(
        (error.message || '').includes('ATTEMPT_LIMIT')
          ? 'ይህን ፈተና የመሞከር ዕድልዎን ጨርሰዋል።'
          : error.message || 'መልሶችን ማስረከብ አልተቻለም።'
      );
    }
    const byId = Object.fromEntries((data.review || []).map((r) => [String(r.id), r]));
    setQuestions((prev) => prev.map((q) => ({ ...q, ...(byId[String(q.id)] || {}) })));
    setResult({ score: data.score, total: data.total });
    if (data.attempt) {
      const next = [data.attempt, ...attempts];
      setAttempts(next);
      saveCache('quiz_attempts_self', next);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <PageHeader
        title={selected ? selected.title : 'ፈተናዎች (Quizzes)'}
        subtitle={selected ? 'መልስዎን ይምረጡ ወይም ይጻፉ' : 'መንፈሳዊ ዕውቀትዎን ይፈትሹ'}
        back={!!selected}
        onBack={() => setSelected(null)}
      />
      <Screen>
        {!canTake ? (
          <Card style={{ alignItems: 'center', borderWidth: 2, borderColor: '#fcd34d', padding: 24 }}>
            <Text style={{ fontSize: 26 }}>⏳</Text>
            <Text style={{ fontSize: 16, fontWeight: '700', color: C.navy }}>አካውንትዎ ማጽደቅ ይጠብቃል</Text>
            <Text style={{ fontSize: 12, color: C.slate600, textAlign: 'center' }}>አስተዳዳሪው አባልነትዎን እንዳጸደቀው ፈተናዎች ወዲያውኑ ይከፈቱልዎታል።</Text>
          </Card>
        ) : selected ? (
          <>
            <Pressable onPress={() => setSelected(null)}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: C.navy, textDecorationLine: 'underline' }}>← ወደ ፈተናዎች ዝርዝር ተመለስ</Text>
            </Pressable>
            {loadingQs && questions.length === 0 ? (
              <Loading label="ጥያቄዎች በመጫን ላይ..." />
            ) : (
              <>
                {questions.map((q, idx) => {
                  const t = q.question_type || 'mcq';
                  const opts = Array.isArray(q.options) ? q.options : t === 'tf' ? ['እውነት', 'ሐሰት'] : [];
                  return (
                    <Card key={q.id}>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: C.navy }}>{idx + 1}. {q.question}</Text>
                      {(t === 'mcq' || t === 'tf') &&
                        opts.map((opt, oi) => {
                          const picked = answers[q.id] !== undefined && Number(answers[q.id]) === oi;
                          const correct = Number(q.correct_index) === oi;
                          let bg = C.slate50;
                          let border = C.slate200;
                          if (result) {
                            if (correct) {
                              bg = C.greenBg;
                              border = '#10b981';
                            } else if (picked) {
                              bg = C.redBg;
                              border = '#f87171';
                            }
                          } else if (picked) {
                            bg = 'rgba(15,32,66,0.06)';
                            border = C.navy;
                          }
                          return (
                            <Pressable
                              key={oi}
                              disabled={!!result}
                              onPress={() => setAnswers({ ...answers, [q.id]: oi })}
                              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 11, borderRadius: 12, borderWidth: 1, backgroundColor: bg, borderColor: border }}
                            >
                              <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: picked ? C.navy : C.slate400, alignItems: 'center', justifyContent: 'center' }}>
                                {picked && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.navy }} />}
                              </View>
                              <Text style={{ fontSize: 14, flex: 1, fontWeight: result && correct ? '700' : '400' }}>{opt}</Text>
                            </Pressable>
                          );
                        })}
                      {t === 'short' && (
                        <>
                          <Input editable={!result} value={answers[q.id] || ''} onChangeText={(v) => setAnswers({ ...answers, [q.id]: v })} placeholder="አጭር መልስዎን ይጻፉ..." />
                          {result && !!q.correct_text && <Text style={{ fontSize: 12, fontWeight: '700', color: '#047857' }}>ትክክለኛ መልስ፡ {q.correct_text}</Text>}
                        </>
                      )}
                      {t === 'essay' && (
                        <>
                          <Input multiline editable={!result} value={answers[q.id] || ''} onChangeText={(v) => setAnswers({ ...answers, [q.id]: v })} placeholder="ማብራሪያዎን እዚህ ይጻፉ..." />
                          {result && !!q.correct_text && <Text style={{ fontSize: 12, fontWeight: '600', color: '#047857' }}>መመሪያ መልስ፡ {q.correct_text}</Text>}
                        </>
                      )}
                      {result && !!q.explanation && (
                        <Text style={{ fontSize: 12, backgroundColor: 'rgba(212,175,55,0.15)', color: C.navy, padding: 10, borderRadius: 12 }}>💡 {q.explanation}</Text>
                      )}
                    </Card>
                  );
                })}
                <Notice err={submitErr} />
                {!result ? (
                  <Button title="መልሶችን አስረክብ" onPress={submit} loading={submitting} />
                ) : (
                  <View style={{ padding: 16, borderRadius: 16, backgroundColor: C.navy, alignItems: 'center' }}>
                    <Text style={{ color: C.gold, fontSize: 18, fontWeight: '800' }}>ውጤትዎ፡ {result.score} / {result.total}</Text>
                  </View>
                )}
              </>
            )}
          </>
        ) : quizzes.length === 0 ? (
          <Empty>ገና የተለቀቀ ፈተና የለም።</Empty>
        ) : (
          quizzes.map((qz) => {
            const prev = attempts.find((a) => a.quiz_id === qz.id);
            return (
              <Pressable key={qz.id} onPress={() => openQuiz(qz)}>
                <Card gold style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: C.navy }}>{qz.title}</Text>
                    <Text style={{ fontSize: 11, color: C.slate500, marginTop: 2 }}>{formatEthiopianDate(qz.created_at, false)}</Text>
                  </View>
                  {prev ? (
                    <View style={{ backgroundColor: '#d1fae5', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
                      <Text style={{ color: C.greenText, fontWeight: '700', fontSize: 12 }}>{prev.score}/{prev.total}</Text>
                    </View>
                  ) : (
                    <View style={{ backgroundColor: C.navy, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10 }}>
                      <Text style={{ color: C.gold, fontWeight: '700', fontSize: 12 }}>ጀምር →</Text>
                    </View>
                  )}
                </Card>
              </Pressable>
            );
          })
        )}
      </Screen>
    </View>
  );
}
