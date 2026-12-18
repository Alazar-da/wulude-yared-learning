import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { useAudioRecorder, useAudioRecorderState, RecordingPresets, AudioModule, setAudioModeAsync } from 'expo-audio';
import { api, signedUrl, isStaffRole } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { loadCache, saveCache } from '../../lib/offlineCache';
import { formatEthiopianDate } from '../../lib/ethiopianDate';
import { compressImage, uploadUri, fileExt } from '../../lib/files';
import { C } from '../../lib/theme';
import { PageHeader, Notice, confirmAsync } from '../../components/ui';
import AudioMini from '../../components/AudioMini';
import { useNetwork } from '../../components/OfflineBanner';
import { downloadAndShare } from '../../components/MediaView';
import { displayName } from '../../lib/options';

const COLS = 'id, sender_id, body, image_path, audio_path, created_at';

function ChatMedia({ imagePath, audioPath, mine }) {
  const { online } = useNetwork();
  const [img, setImg] = useState('');
  const [audio, setAudio] = useState('');
  useEffect(() => {
    let active = true;
    if (!online) return;
    if (imagePath) signedUrl(imagePath).then((u) => active && setImg(u));
    if (audioPath) signedUrl(audioPath).then((u) => active && setAudio(u));
    return () => {
      active = false;
    };
  }, [imagePath, audioPath, online]);

  return (
    <View style={{ gap: 6, marginTop: 4 }}>
      {!!img && (
        <View>
          <Image source={{ uri: img }} style={{ width: 220, height: 220, borderRadius: 12 }} contentFit="cover" />
          <Pressable onPress={() => downloadAndShare(img, 'chat-image.jpg').catch(() => {})}>
            <Text style={{ fontSize: 10, textDecorationLine: 'underline', marginTop: 2, color: mine ? C.slate300 : C.slate500 }}>⬇️ አውርድ</Text>
          </Pressable>
        </View>
      )}
      {!!audio && <AudioMini uri={audio} dark={mine} />}
    </View>
  );
}

export default function ChatScreen() {
  const { member: me } = useAuth();
  const { online } = useNetwork();
  const listRef = useRef(null);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recState = useAudioRecorderState(recorder);

  const [messages, setMessages] = useState(() => loadCache('chat_messages', []));
  const [profiles, setProfiles] = useState(() => loadCache('chat_profiles', {}));
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [err, setErr] = useState('');

  const isStaff = isStaffRole(me?.role);
  const recording = recState.isRecording;

  const fetchMessages = useCallback(async () => {
    try {
      // የመጨረሻዎቹ 80 መልዕክቶች (ድሮ የመጀመሪያዎቹ 80 ብቻ ይመጡ ነበር)
      const { data: msgs, error } = await api
        .from('chat_messages')
        .select(COLS)
        .order('created_at', { ascending: false })
        .limit(80);
      if (error) {
        setErr(error.message);
        return;
      }
      const ordered = (msgs || []).reverse();
      setMessages(ordered);
      saveCache('chat_messages', ordered);

      const { data: pubs } = await api.from('members_public').select('id, title, full_name, role');
      if (pubs) {
        const map = {};
        pubs.forEach((p) => {
          map[p.id] = p;
        });
        setProfiles(map);
        saveCache('chat_profiles', map);
      }
    } catch {
      // offline
    }
  }, []);

  useEffect(() => {
    if (!online) return;
    fetchMessages();
    const channel = api
      .channel('public:chat_messages')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages' }, () => fetchMessages())
      .subscribe();
    return () => {
      api.removeChannel(channel);
    };
  }, [online, fetchMessages]);

  function append(row) {
    setMessages((prev) => {
      if (prev.some((m) => m.id === row.id)) return prev;
      const next = [...prev, row];
      saveCache('chat_messages', next);
      return next;
    });
  }

  async function insertMessage(fields) {
    const { data, error } = await api
      .from('chat_messages')
      .insert({ sender_id: me.id, ...fields })
      .select(COLS)
      .single();
    if (error) throw error;
    if (data) append(data);
  }

  async function sendText() {
    setErr('');
    const clean = text.trim();
    if (!clean || !me?.id) return;
    if (!online) return setErr('መልዕክት ለመላክ ኢንተርኔት ያስፈልጋል።');
    setSending(true);
    try {
      await insertMessage({ body: clean });
      setText('');
    } catch (e) {
      setErr(e?.message || 'መልዕክት መላክ አልተቻለም።');
    } finally {
      setSending(false);
    }
  }

  async function pickImage() {
    setMenuOpen(false);
    setErr('');
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (res.canceled || !me?.id) return;
    setSending(true);
    try {
      const uri = await compressImage(res.assets[0].uri, 1080, 0.72);
      const path = `chat/${me.id}/${Date.now()}.jpg`;
      await uploadUri(uri, path, 'image/jpeg');
      await insertMessage({ body: text.trim() || '📷 ፎቶ', image_path: path });
      setText('');
    } catch (e) {
      setErr(e?.message || 'ፎቶ መላክ አልተቻለም።');
    } finally {
      setSending(false);
    }
  }

  async function pickAudioFile() {
    setMenuOpen(false);
    setErr('');
    const res = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true });
    if (res.canceled || !me?.id) return;
    const a = res.assets[0];
    setSending(true);
    try {
      const path = `chat/${me.id}/audio_${Date.now()}.${fileExt(a.name) || 'mp3'}`;
      await uploadUri(a.uri, path, a.mimeType || 'audio/mpeg');
      await insertMessage({ body: '🎧 የድምፅ መልዕክት', audio_path: path });
    } catch (e) {
      setErr(e?.message || 'ድምፅ መላክ አልተቻለም።');
    } finally {
      setSending(false);
    }
  }

  async function toggleRecord() {
    setErr('');
    setMenuOpen(false);
    if (recording) {
      try {
        await recorder.stop();
        const uri = recorder.uri;
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        if (!uri || !me?.id) return;
        setSending(true);
        const path = `chat/${me.id}/voice_${Date.now()}.m4a`;
        await uploadUri(uri, path, 'audio/mp4');
        await insertMessage({ body: '🎤 የድምፅ መልዕክት', audio_path: path });
      } catch (e) {
        setErr(e?.message || 'የድምፅ መልዕክት መላክ አልተቻለም።');
      } finally {
        setSending(false);
      }
      return;
    }
    try {
      const { granted } = await AudioModule.requestRecordingPermissionsAsync();
      if (!granted) throw new Error('perm');
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      setErr('ማይክሮፎን መክፈት አልተቻለም (ፈቃድ ይስጡ ወይም የድምፅ ፋይል ይጠቀሙ)።');
    }
  }

  async function handleDelete(id) {
    if (!(await confirmAsync('ይህን መልዕክት ማጥፋት ይፈልጋሉ?', 'አጥፋ'))) return;
    const { error } = await api.from('chat_messages').delete().eq('id', id);
    if (!error) {
      const next = messages.filter((m) => m.id !== id);
      setMessages(next);
      saveCache('chat_messages', next);
    }
  }

  const recSecs = Math.floor((recState.durationMillis || 0) / 1000);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.chatBg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <PageHeader title="የማኅበሩ መወያያ" subtitle="ለሁሉም የማኅበሩ አባላት ክፍት" back={false} />
      {!!err && (
        <View style={{ paddingHorizontal: 12, paddingTop: 8 }}>
          <Notice err={err} />
        </View>
      )}

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => String(m.id)}
        contentContainerStyle={{ padding: 12, gap: 10, flexGrow: 1 }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={
          <View style={{ backgroundColor: 'rgba(255,255,255,0.8)', borderRadius: 16, padding: 24, marginTop: 24 }}>
            <Text style={{ textAlign: 'center', color: C.slate500 }}>ገና መልዕክት የለም። የመጀመሪያውን ሰላምታ ይላኩ!</Text>
          </View>
        }
        renderItem={({ item: m }) => {
          const mine = m.sender_id === me?.id;
          const sender = profiles[m.sender_id];
          return (
            <View style={{ alignItems: mine ? 'flex-end' : 'flex-start' }}>
              <View
                style={{
                  maxWidth: '84%',
                  borderRadius: 16,
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  backgroundColor: mine ? C.navy : C.white,
                  borderWidth: mine ? 0 : 1,
                  borderColor: C.slate200,
                  borderBottomRightRadius: mine ? 4 : 16,
                  borderBottomLeftRadius: mine ? 16 : 4,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginBottom: 2 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: mine ? C.gold : C.navy }}>{displayName(sender) || 'አባል'}</Text>
                  {(mine || isStaff) && (
                    <Pressable onPress={() => handleDelete(m.id)} hitSlop={8}>
                      <Text style={{ fontSize: 10, opacity: 0.6 }}>🗑️</Text>
                    </Pressable>
                  )}
                </View>
                {!!m.body && <Text style={{ fontSize: 14, color: mine ? C.white : C.text }}>{m.body}</Text>}
                {!!(m.image_path || m.audio_path) && <ChatMedia imagePath={m.image_path} audioPath={m.audio_path} mine={mine} />}
                <Text style={{ fontSize: 9, marginTop: 4, textAlign: 'right', color: mine ? C.slate300 : C.slate400 }}>
                  {formatEthiopianDate(m.created_at, false)}
                </Text>
              </View>
            </View>
          );
        }}
      />

      {menuOpen && (
        <View style={{ position: 'absolute', left: 12, bottom: 64, zIndex: 40, backgroundColor: C.white, borderWidth: 2, borderColor: C.gold, borderRadius: 16, padding: 8, gap: 4, width: 200 }}>
          {[
            { icon: '📷', label: 'ፎቶ ላክ', onPress: pickImage },
            { icon: '🎤', label: 'ድምፅ ቅዳ', onPress: toggleRecord },
            { icon: '📎', label: 'የድምፅ ፋይል ላክ', onPress: pickAudioFile },
          ].map((it) => (
            <Pressable key={it.label} onPress={it.onPress} disabled={sending} style={{ flexDirection: 'row', gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12 }}>
              <Text>{it.icon}</Text>
              <Text style={{ fontSize: 13, fontWeight: '700', color: C.navy }}>{it.label}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.slate300, paddingHorizontal: 10, paddingVertical: 8 }}>
        {recording ? (
          <Pressable onPress={toggleRecord} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: C.red }}>
            <Text style={{ color: C.white, fontSize: 12, fontWeight: '700' }}>⏹️ አቁምና ላክ ({recSecs}s)</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => setMenuOpen((v) => !v)}
            disabled={sending}
            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: C.slate100, borderWidth: 2, borderColor: C.slate300, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ fontSize: 18, fontWeight: '700', color: C.navy }}>{menuOpen ? '✕' : '+'}</Text>
          </Pressable>
        )}
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={recording ? 'ድምፅ እየተቀዳ ነው...' : 'መልዕክት ይጻፉ...'}
          placeholderTextColor={C.slate400}
          editable={!sending && !recording}
          multiline
          style={{ flex: 1, maxHeight: 110, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: C.slate300, fontSize: 14, color: C.text }}
        />
        <Pressable
          onPress={sendText}
          disabled={sending || !text.trim()}
          style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: C.navy, opacity: sending || !text.trim() ? 0.5 : 1 }}
        >
          <Text style={{ color: C.gold, fontSize: 12, fontWeight: '700' }}>{sending ? '...' : '➤ ላክ'}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
