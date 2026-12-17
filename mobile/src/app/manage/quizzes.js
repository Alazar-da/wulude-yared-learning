import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { formatEthiopianDate } from '../../lib/ethiopianDate';
import { C } from '../../lib/theme';
import { Button, Card, H, Input, Label, Notice, PageHeader, Screen, confirmAsync } from '../../components/ui';
import StaffGuard from '../../components/StaffGuard';

const EMPTY_Q = () => ({ question_type: 'mcq', question: '', options: ['', '', '', ''], correct_index: 0, correct_text: '', explanation: '' });
const TYPES = [
  { key: 'mcq', label: '4 ምርጫ' },
  { key: 'tf', label: 'እውነት/ሐሰት' },
  { key: 'short', label: 'አጭር መልስ' },
  { key: 'essay', label: 'ማብራሪያ' },
];

function Radio({ on }) {
  return (
    <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: on ? C.navy : C.slate400, alignItems: 'center', justifyContent: 'center' }}>
      {on && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.navy }} />}
    </View>
  );
}

function QuizEditor() {
  const { member } = useAuth();
  const [title, setTitle] = useState('');
  const [questions, setQuestions] = useState([EMPTY_Q()]);
  const [quizzes, setQuizzes] = useState([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase.from('quizzes').select('id, title, created_at').order('created_at', { ascending: false });
    if (data) setQuizzes(data);
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const updateQ = (i, patch) => setQuestions((prev) => prev.map((q, idx) => (idx === i ? { ...q, ...patch } : q)));
  const updateOpt = (qi, oi, v) =>
    setQuestions((prev) => prev.map((q, idx) => (idx !== qi ? q : { ...q, options: q.options.map((o, j) => (j === oi ? v : o)) })));

  async function handleSave() {
    setErr('');
    setMsg('');
    if (!member?.id) return;
    if (!title.trim()) return setErr('እባክዎ የፈተናውን ርዕስ ያስገቡ።');
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.question.trim()) return setErr(`ጥያቄ ${i + 1} ባዶ ነው።`);
      if (q.question_type === 'mcq' && q.options.some((o) => !o.trim())) return setErr(`ጥያቄ ${i + 1} ላይ ሁሉንም 4 አማራጮች ይሙሉ።`);
      if (q.question_type === 'short' && !q.correct_text.trim()) return setErr(`ጥያቄ ${i + 1} ላይ ትክክለኛውን አጭር መልስ ያስገቡ።`);
    }
    setSaving(true);
    try {
      const { data: quiz, error: qErr } = await supabase
        .from('quizzes')
        .insert({ title: title.trim(), created_by: member.id })
        .select('id, title, created_at')
        .single();
      if (qErr || !quiz) throw qErr || new Error('ፈተናውን መፍጠር አልተቻለም።');

      const rows = questions.map((q) => {
        const base = { quiz_id: quiz.id, question: q.question.trim(), explanation: q.explanation.trim() || null };
        if (q.question_type === 'tf')
          return { ...base, question_type: 'tf', options: ['እውነት', 'ሐሰት'], correct_index: Number(q.correct_index) === 1 ? 1 : 0, correct_text: null };
        if (q.question_type === 'short')
          return { ...base, question_type: 'short', options: null, correct_index: null, correct_text: q.correct_text.trim() };
        if (q.question_type === 'essay')
          return { ...base, question_type: 'essay', options: null, correct_index: null, correct_text: q.correct_text.trim() || null };
        return { ...base, question_type: 'mcq', options: q.options.map((o) => o.trim()), correct_index: Number(q.correct_index) || 0, correct_text: null };
      });
      const { error: qqErr } = await supabase.from('quiz_questions').insert(rows);
      if (qqErr) throw qqErr;
      setTitle('');
      setQuestions([EMPTY_Q()]);
      setMsg('ፈተናው እና ጥያቄዎቹ በትክክል ተቀምጠዋል!');
      await load();
    } catch (e) {
      setErr(e?.message || 'ፈተናውን ማስቀመጥ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  }

  async function deleteQuiz(id) {
    if (!(await confirmAsync('ይህን ፈተና ማጥፋት ይፈልጋሉ?', 'አጥፋ'))) return;
    await supabase.from('quiz_questions').delete().eq('quiz_id', id);
    await supabase.from('quizzes').delete().eq('id', id);
    setQuizzes((prev) => prev.filter((q) => q.id !== id));
  }

  return (
    <Screen>
      <Card gold>
        <H>➕ አዲስ ፈተና ፍጠር</H>
        <Notice msg={msg} err={err} />
        <View>
          <Label>የፈተናው ርዕስ *</Label>
          <Input value={title} onChangeText={setTitle} placeholder="ምሳሌ፡ የትምህርተ ሃይማኖት ፈተና 1" />
        </View>

        {questions.map((q, idx) => (
          <View key={idx} style={{ padding: 14, borderRadius: 12, borderWidth: 2, borderColor: C.slate200, backgroundColor: C.slate50, gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: C.navy }}>ጥያቄ #{idx + 1}</Text>
              {questions.length > 1 && (
                <Pressable onPress={() => setQuestions((prev) => prev.filter((_, i) => i !== idx))}>
                  <Text style={{ fontSize: 12, color: C.red, fontWeight: '600' }}>✕ አጥፋ</Text>
                </Pressable>
              )}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {TYPES.map((t) => {
                const on = q.question_type === t.key;
                return (
                  <Pressable
                    key={t.key}
                    onPress={() => updateQ(idx, { question_type: t.key, correct_index: 0 })}
                    style={{ width: '48%', paddingVertical: 7, borderRadius: 8, borderWidth: 1, alignItems: 'center', backgroundColor: on ? C.navy : C.white, borderColor: on ? C.navy : C.slate300 }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: on ? C.gold : C.slate700 }}>{t.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Input value={q.question} onChangeText={(v) => updateQ(idx, { question: v })} placeholder="ጥያቄውን እዚህ ይጻፉ..." />

            {q.question_type === 'mcq' && (
              <View style={{ gap: 8 }}>
                {q.options.map((opt, oi) => (
                  <View key={oi} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Pressable onPress={() => updateQ(idx, { correct_index: oi })} hitSlop={8}>
                      <Radio on={q.correct_index === oi} />
                    </Pressable>
                    <Input style={{ flex: 1, paddingVertical: 7 }} value={opt} onChangeText={(v) => updateOpt(idx, oi, v)} placeholder={`አማራጭ ${oi + 1}`} />
                  </View>
                ))}
                <Text style={{ fontSize: 11, color: C.slate500 }}>ትክክለኛውን መልስ በክብ ምልክቱ ይምረጡ</Text>
              </View>
            )}

            {q.question_type === 'tf' && (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {['እውነት', 'ሐሰት'].map((lbl, oi) => {
                  const on = q.correct_index === oi;
                  return (
                    <Pressable
                      key={lbl}
                      onPress={() => updateQ(idx, { correct_index: oi })}
                      style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 12, borderWidth: 1, backgroundColor: on ? C.greenBg : C.white, borderColor: on ? '#10b981' : C.slate300 }}
                    >
                      <Radio on={on} />
                      <Text style={{ fontWeight: '600' }}>{lbl}</Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {(q.question_type === 'short' || q.question_type === 'essay') && (
              <Input
                value={q.correct_text}
                onChangeText={(v) => updateQ(idx, { correct_text: v })}
                placeholder={q.question_type === 'short' ? 'ትክክለኛ አጭር መልስ...' : 'የማብራሪያ መመሪያ መልስ (አማራጭ)...'}
              />
            )}
            <Input style={{ fontSize: 12, paddingVertical: 7 }} value={q.explanation} onChangeText={(v) => updateQ(idx, { explanation: v })} placeholder="መልሱ ከታየ በኋላ የሚነበብ ማብራሪያ (አማራጭ)" />
          </View>
        ))}

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button variant="outline" title="+ ሌላ ጥያቄ" onPress={() => setQuestions((prev) => [...prev, EMPTY_Q()])} />
          <Button style={{ flex: 1 }} title="💾 ፈተናውን አስቀምጥ" onPress={handleSave} loading={saving} />
        </View>
      </Card>

      <Card>
        <H>የተለቀቁ ፈተናዎች ({quizzes.length})</H>
        {quizzes.length === 0 ? (
          <Text style={{ fontSize: 12, color: C.slate500 }}>ገና ፈተና የለም።</Text>
        ) : (
          quizzes.map((qz) => (
            <View key={qz.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 10, borderRadius: 12, backgroundColor: C.slate50, borderWidth: 1, borderColor: C.slate200 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: C.navy }}>{qz.title}</Text>
                <Text style={{ fontSize: 11, color: C.slate500 }}>{formatEthiopianDate(qz.created_at, false)}</Text>
              </View>
              <Pressable onPress={() => deleteQuiz(qz.id)} hitSlop={8}>
                <Text style={{ fontSize: 12, color: C.red, fontWeight: '700' }}>🗑️ አጥፋ</Text>
              </Pressable>
            </View>
          ))
        )}
      </Card>
    </Screen>
  );
}

export default function AdminQuizzesScreen() {
  return (
    <View style={{ flex: 1 }}>
      <PageHeader title="የፈተና አስተዳደር (Quizzes)" subtitle="ምርጫ፣ እውነት/ሐሰት፣ አጭር መልስ እና ማብራሪያ" fallbackHref="/admin" />
      <StaffGuard>
        <QuizEditor />
      </StaffGuard>
    </View>
  );
}
