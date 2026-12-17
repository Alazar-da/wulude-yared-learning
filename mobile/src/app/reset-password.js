import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { supabase } from '../lib/supabase';
import { createSessionFromUrl } from '../lib/authLinks';
import { C } from '../lib/theme';
import { Button, Label, Notice, PasswordInput } from '../components/ui';
import { Logo } from '../components/Splash';

export default function ResetPasswordScreen() {
  const router = useRouter();
  const url = Linking.useLinkingURL();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  // ከኢሜይሉ ሊንክ የመጣውን ጊዜያዊ session እናስገባለን
  useEffect(() => {
    if (!url) return;
    createSessionFromUrl(url).catch(() =>
      setError('ሊንኩ ጊዜው አልፎበታል ወይም ትክክል አይደለም። እባክዎ እንደገና ይጠይቁ።')
    );
  }, [url]);

  async function onSubmit() {
    setError('');
    setMessage('');
    if (password.length < 6) return setError('የይለፍ ቃል ቢያንስ 6 ፊደል/ቁጥር መሆን አለበት።');
    if (password !== confirm) return setError('ሁለቱ የይለፍ ቃሎች አይመሳሰሉም።');
    setLoading(true);
    const { error: e } = await supabase.auth.updateUser({ password });
    if (e) {
      setError(e.message || 'የይለፍ ቃሉን መቀየር አልተቻለም። እባክዎ ሊንኩን እንደገና ይጠይቁ።');
      setLoading(false);
      return;
    }
    setMessage('የይለፍ ቃልዎ በትክክል ተቀይሯል! ወደ አፑ በመግባት ላይ...');
    setTimeout(() => router.replace('/'), 1500);
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.navy }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 16 }} keyboardShouldPersistTaps="handled">
      <View style={{ backgroundColor: C.white, borderRadius: 18, borderWidth: 2, borderColor: 'rgba(212,175,55,0.6)', overflow: 'hidden', maxWidth: 480, width: '100%', alignSelf: 'center' }}>
        <View style={{ backgroundColor: C.navy, paddingVertical: 20, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: C.gold, gap: 8 }}>
          <Logo size={64} />
          <Text style={{ color: C.gold, fontSize: 20, fontWeight: '700' }}>አዲስ የይለፍ ቃል መቀየሪያ</Text>
        </View>
        <View style={{ padding: 20, gap: 14 }}>
          <Notice msg={message} err={error} />
          <View>
            <Label>አዲስ የይለፍ ቃል</Label>
            <PasswordInput value={password} onChangeText={setPassword} placeholder="ቢያንስ 6 ፊደል/ቁጥር" />
          </View>
          <View>
            <Label>አዲሱን የይለፍ ቃል ደግመው ያስገቡ</Label>
            <PasswordInput value={confirm} onChangeText={setConfirm} />
          </View>
          <Button title="የይለፍ ቃሉን አስቀምጥ" onPress={onSubmit} loading={loading} />
          <Pressable onPress={() => router.replace('/login')}>
            <Text style={{ textAlign: 'center', fontSize: 12, fontWeight: '600', color: C.navy, textDecorationLine: 'underline' }}>← ወደ መግቢያ ተመለስ</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}
