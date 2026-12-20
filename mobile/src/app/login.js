import { useState } from 'react';
import { ImageBackground, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { api, isApiConfigured, API_URL } from '../lib/api';
import { signInWithGoogle } from '../lib/authLinks';
import { useAuth } from '../lib/auth';
import { C } from '../lib/theme';
import { Button, Input, Label, Notice, PasswordInput } from '../components/ui';

const PATTERN = require('../../assets/brand/pattern-gold.jpg');
const BADGE = require('../../assets/splash-icon.png');

// መግቢያ፡ አባላት በGmail (Google) ይገባሉ፤ ከዚያ የአባልነት ቅጽ ይሞላሉ እና አስተዳዳሪው እስኪያጸድቅ ይጠብቃሉ።
// አስተዳዳሪው በሰርቨሩ .env ውስጥ ባለው የተጠቃሚ ስም እና የይለፍ ቃል (ADMIN_USERNAME, ADMIN_PASSWORD) ይገባል።
export default function LoginScreen() {
  const router = useRouter();
  const { session, member, refreshMember } = useAuth();
  const [showAdmin, setShowAdmin] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (session && member?.status === 'approved') return <Redirect href="/" />;

  const netError = (e) =>
    e?.status === 0 || /network|fetch/i.test(e?.message || '')
      ? `ሰርቨሩን (${API_URL}) ማግኘት አልተቻለም። ኢንተርኔት መኖሩን ያረጋግጡ።`
      : null;

  async function routeAfterLogin(userId) {
    const { data: m } = await api.from('members').select('status').eq('id', userId).maybeSingle();
    if (!m) return router.replace('/register');
    if (m.status === 'pending') return router.replace('/pending');
    if (m.status === 'rejected' || m.status === 'suspended') {
      await api.auth.signOut();
      setError('የአባልነት ጥያቄዎ አልጸደቀም። እባክዎ አስተዳዳሪን ያነጋግሩ።');
      setLoading(false);
      return;
    }
    await refreshMember();
    router.replace('/');
  }

  async function handleGoogle() {
    setError('');
    setLoading(true);
    try {
      const s = await signInWithGoogle();
      if (s?.user) await routeAfterLogin(s.user.id);
      else setLoading(false);
    } catch (e) {
      setError(netError(e) || 'በGmail መግባት አልተቻለም። እባክዎ ደግመው ይሞክሩ።');
      setLoading(false);
    }
  }

  async function handleAdmin() {
    setError('');
    if (!username.trim() || !password) return setError('የተጠቃሚ ስም እና የይለፍ ቃል ያስገቡ።');
    setLoading(true);
    const { error: e } = await api.auth.signInAdmin({ username: username.trim(), password });
    if (e) {
      setLoading(false);
      return setError(netError(e) || e.message || 'መግባት አልተቻለም።');
    }
    await refreshMember();
    setLoading(false);
    router.replace('/admin');
  }

  return (
    <ImageBackground source={PATTERN} resizeMode="repeat" style={{ flex: 1, backgroundColor: C.navy }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 20 }} keyboardShouldPersistTaps="handled">
          <View style={{ backgroundColor: C.white, borderRadius: 20, borderWidth: 2, borderColor: C.gold, overflow: 'hidden', maxWidth: 480, width: '100%', alignSelf: 'center' }}>
            <View style={{ backgroundColor: C.navy, alignItems: 'center', paddingVertical: 22, gap: 6, borderBottomWidth: 2, borderBottomColor: C.gold }}>
              <Image source={BADGE} style={{ width: 120, height: 120 }} contentFit="contain" />
              <Text style={{ color: C.gold, fontSize: 20, fontWeight: '800' }}>ውሉደ ያሬድ ዘ-ጃቴ</Text>
              <Text style={{ color: C.slate200, fontSize: 11, textAlign: 'center', paddingHorizontal: 12 }}>የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል ዲያቆናት ማኅበር</Text>
            </View>
            <View style={{ padding: 20, gap: 14 }}>
              {!isApiConfigured && <Notice err="EXPO_PUBLIC_API_URL (የድረ-ገጹ አድራሻ) አልተሞላም፤ mobile/.env.local ወይም eas.json ይመልከቱ።" />}
              <Notice err={error} />

              <Button
                title="G   በGmail ይግቡ / ይመዝገቡ"
                variant="outline"
                onPress={handleGoogle}
                disabled={loading}
                style={{ borderWidth: 1, borderColor: C.slate300 }}
                textStyle={{ color: '#1e293b' }}
              />
              <Text style={{ fontSize: 11, color: C.slate500, textAlign: 'center' }}>
                አዲስ አባል፡ በGmail ከገቡ በኋላ የአባልነት ቅጹን ይሞላሉ፤ አስተዳዳሪው ሲያጸድቅ መጠቀም ይጀምራሉ።
              </Text>

              <Pressable onPress={() => { setShowAdmin((v) => !v); setError(''); }} style={{ alignSelf: 'center', paddingVertical: 4 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: C.navy, textDecorationLine: 'underline' }}>
                  {showAdmin ? '▲ የአስተዳዳሪ መግቢያን ዝጋ' : '🔐 የአስተዳዳሪ መግቢያ'}
                </Text>
              </Pressable>

              {showAdmin && (
                <View style={{ gap: 12, borderTopWidth: 1, borderTopColor: C.slate200, paddingTop: 12 }}>
                  <View>
                    <Label>የተጠቃሚ ስም (Username)</Label>
                    <Input value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} placeholder="admin" />
                  </View>
                  <View>
                    <Label>የይለፍ ቃል (Password)</Label>
                    <PasswordInput value={password} onChangeText={setPassword} onSubmitEditing={handleAdmin} />
                  </View>
                  <Button title={loading ? 'በመግባት ላይ...' : 'ግባ'} onPress={handleAdmin} loading={loading} />
                </View>
              )}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
}
