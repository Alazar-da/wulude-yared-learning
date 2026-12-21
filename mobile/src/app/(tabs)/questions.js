import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { api, isAdminRole, isStaffRole, MEDIA_BUCKET } from '../../lib/api';
import { removeFiles } from '../../components/AdminForm';
import { useAuth } from '../../lib/auth';
import { loadCache, saveCache } from '../../lib/offlineCache';
import { formatEthiopianDate } from '../../lib/ethiopianDate';
import { uploadUri, fileExt, compressImage } from '../../lib/files';
import { C } from '../../lib/theme';
import { Button, Card, Empty, H, Input, Notice, PageHeader, Screen, confirmAsync } from '../../components/ui';
import MediaView from '../../components/MediaView';
import { useNetwork } from '../../components/OfflineBanner';

export default function QuestionsScreen() {
  const { member: me } = useAuth();
  const { online } = useNetwork();
  const [questions, setQuestions] = useState(() => loadCache('qa_questions', []));
  const [body, setBody] = useState('');
  const [file, setFile] = useState(null);
  const [sending, setSending] = useState(false);
  const [answeringId, setAnsweringId] = useState(null);
  const [answerText, setAnswerText] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const isStaff = isStaffRole(me?.role);
  const isAdmin = isAdminRole(me?.role);

  // አስተዳዳሪው ማንኛውንም ጥያቄ (ከመልሱ እና ከተያያዙ ፋይሎች ጋር) ማጥፋት ይችላል
  async function handleDelete(q) {
    setErr('');
    setMsg('');
    if (!(await confirmAsync('ይህ ጥያቄ ከመልሱ ጋር ይጥፋ? ሊመለስ አይችልም።', 'አጥፋ'))) return;
    const { error } = await api.from('questions').delete().eq('id', q.id);
    if (error) return setErr(error.message || 'ማጥፋት አልተቻለም።');
    await removeFiles(MEDIA_BUCKET, [q.file_path, q.answer_file_path]);
    setQuestions((prev) => prev.filter((x) => x.id !== q.id));
    setMsg('ጥያቄው ተሰርዟል።');
  }

  const load = useCallback(async () => {
    if (!online) return;
    const { data, error } = await api.from('questions').select('*').order('created_at', { ascending: false });
    if (!error && data) {
      setQuestions(data);
      saveCache('qa_questions', data);
    }
  }, [online]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  async function pickFile() {
    const res = await DocumentPicker.getDocumentAsync({ type: ['image/*', 'audio/*'], copyToCacheDirectory: true });
    if (!res.canceled) setFile(res.assets[0]);
  }

  async function handleAsk() {
    setErr('');
    setMsg('');
    if (!body.trim() || !me?.id) return;
    setSending(true);
    try {
      let filePath = null;
      if (file) {
        const isImg = (file.mimeType || '').startsWith('image/');
        const uri = isImg ? await compressImage(file.uri) : file.uri;
        filePath = `questions/${me.id}/${Date.now()}.${isImg ? 'jpg' : fileExt(file.name)}`;
        await uploadUri(uri, filePath, isImg ? 'image/jpeg' : file.mimeType);
      }
      const { error } = await api.from('questions').insert({
        asker_id: me.id,
        body: body.trim(),
        file_path: filePath,
        approved: false,
      });
      if (error) throw error;
      setBody('');
      setFile(null);
      setMsg('ጥያቄዎ ተልኳል! መምህሩ ሲመልሱት እዚህ ይታያል።');
      await load();
    } catch (e) {
      setErr(e?.message || 'ጥያቄውን መላክ አልተቻለም።');
    } finally {
      setSending(false);
    }
  }

  async function handleAnswer(id) {
    if (!answerText.trim() || !me?.id) return;
    const { error } = await api
      .from('questions')
      .update({ answer: answerText.trim(), answered_by: me.id, approved: true })
      .eq('id', id);
    if (!error) {
      setAnsweringId(null);
      setAnswerText('');
      await load();
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <PageHeader title="ጥያቄና መልስ" subtitle="መንፈሳዊ ጥያቄዎችዎን ይጠይቁ" back={false} />
      <Screen
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load().catch(() => {});
              setRefreshing(false);
            }}
          />
        }
      >
        <Card gold>
          <H>❓ አዲስ ጥያቄ ይጠይቁ</H>
          <Notice msg={msg} err={err} />
          <Input multiline value={body} onChangeText={setBody} placeholder="ጥያቄዎን እዚህ ይጻፉ..." />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <Pressable onPress={pickFile} style={{ backgroundColor: C.slate100, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: C.slate300 }}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: C.navy }}>📎 ፎቶ / ድምፅ አያይዝ (አማራጭ)</Text>
            </Pressable>
            {file && (
              <Pressable onPress={() => setFile(null)}>
                <Text style={{ fontSize: 12, color: '#047857' }} numberOfLines={1}>{file.name}  ✕</Text>
              </Pressable>
            )}
            <Button small title={sending ? 'በመላክ ላይ...' : 'ጥያቄ ላክ'} onPress={handleAsk} loading={sending} disabled={!body.trim()} />
          </View>
        </Card>

        {questions.length === 0 ? (
          <Empty>ገና ጥያቄ የለም።</Empty>
        ) : (
          questions.map((q) => (
            <Card key={q.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ backgroundColor: q.approved ? '#d1fae5' : '#fef3c7', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 }}>
                  <Text style={{ fontSize: 10, fontWeight: '700', color: q.approved ? C.greenText : C.amberText }}>
                    {q.approved ? '✅ የተመለሰ' : '⏳ መልስ በመጠባበቅ ላይ'}
                  </Text>
                </View>
                <Text style={{ fontSize: 11, color: C.slate400 }}>{formatEthiopianDate(q.created_at, false)}</Text>
              </View>
              <Text style={{ fontSize: 14, fontWeight: '600', color: C.navy }}>{q.body}</Text>
              {!!q.file_path && <MediaView path={q.file_path} allowDownload={false} />}
              {!!q.answer && (
                <View style={{ padding: 12, borderRadius: 12, backgroundColor: 'rgba(15,32,66,0.05)', borderLeftWidth: 4, borderLeftColor: C.gold }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: C.navy, marginBottom: 4 }}>📖 መልስ፡</Text>
                  <Text style={{ fontSize: 14, color: '#1e293b' }}>{q.answer}</Text>
                </View>
              )}
              {!!q.answer_file_path && <MediaView path={q.answer_file_path} allowDownload={false} />}
              {isStaff &&
                (answeringId === q.id ? (
                  <View style={{ gap: 8 }}>
                    <Input multiline value={answerText} onChangeText={setAnswerText} placeholder="መልስዎን ይጻፉ..." />
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Button small title="መልስ አስቀምጥና አጽድቅ" onPress={() => handleAnswer(q.id)} />
                      <Button small variant="light" title="ተው" onPress={() => setAnsweringId(null)} />
                    </View>
                  </View>
                ) : (
                  <Pressable
                    onPress={() => {
                      setAnsweringId(q.id);
                      setAnswerText(q.answer || '');
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: C.navy, textDecorationLine: 'underline' }}>
                      ✍️ {q.answer ? 'መልሱን አስተካክል' : 'መልስ ስጥ'}
                    </Text>
                  </Pressable>
                ))}
              {isAdmin && (
                <Pressable onPress={() => handleDelete(q)} style={{ alignSelf: 'flex-end' }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: C.red }}>🗑️ አጥፋ</Text>
                </Pressable>
              )}
            </Card>
          ))
        )}
      </Screen>
    </View>
  );
}
