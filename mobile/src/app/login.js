import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Link, Redirect, useRouter } from 'expo-router';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { signInWithGoogle, redirectUrl } from '../lib/authLinks';
import { useAuth } from '../lib/auth';
import { C } from '../lib/theme';
import { Button, Input, Label, Notice, PasswordInput } from '../components/ui';
import { Logo } from '../components/Splash';

export default function LoginScreen() {
  const router = useRouter();
  const { session, member, refreshMember } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'forgot'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  if (session && member?.status === 'approved') return <Redirect href="/" />;

  function switchMode(m) {
    setMode(m);
    setError('');
    setMessage('');
  }

  async function routeAfterLogin(userId) {
    const { data: m } = await supabase.from('members').select('status').eq('id', userId).maybeSingle();
    if (!m) return router.replace('/register');
    if (m.status === 'pending') return router.replace('/pending');
    if (m.status === 'rejected') {
      await supabase.auth.signOut();
      setError('የአባልነት ጥያቄዎ ውድቅ ተደርጓል። እባክዎ አስተዳዳሪን ያነጋግሩ።');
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
    } catch {
      setError('በGoogle መግባት አልተቻለም። እባክዎ ደግመው ይሞክሩ ወይም በኢሜይል ይግቡ።');
      setLoading(false);
    }
  }

  async function onSubmit() {
    setError('');
    setMessage('');
    if (!email.trim()) {
      setError('እባክዎ ኢሜይልዎን ያስገቡ።');
      return;
    }
    setLoading(true);

    if (mode === 'forgot') {
      const { error: e } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: redirectUrl('reset-password'),
      });
      if (e) setError(e.message || 'የማስተካከያ ሊንክ መላክ አልተቻለም።');
      else setMessage('የፓስወርድ መቀየሪያ ሊንክ ወደ ኢሜይልዎ ተልኳል። እባክዎ ኢሜይልዎን (Inbox/Spam) በዚሁ ስልክ ይክፈቱ።');
      setLoading(false);
      return;
    }

    if (password.length < 6) {
      setError('የይለፍ ቃል ቢያንስ 6 ፊደል/ቁጥር መሆን አለበት።');
      setLoading(false);
      return;
    }

    if (mode === 'signup') {
      const { data, error: e } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: redirectUrl('auth/callback') },
      });
      if (e) {
        setError(e.message || 'መመዝገብ አልተቻለም።');
        setLoading(false);
        return;
      }
      if (data?.session) {
        router.replace('/register');
        return;
      }
      setMessage('የማረጋገጫ ሊንክ ወደ ኢሜይልዎ ተልኳል። እባክዎ ኢሜይልዎን ያረጋግጡ።');
      setLoading(false);
      return;
    }

    const { data, error: e } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (e) {
      setError('ኢሜይል ወይም የይለፍ ቃል ትክክል አይደለም። (ከረሱት ከታች "የይለፍ ቃል ረሳሁ?" የሚለውን ይጫኑ)');
      setLoading(false);
      return;
    }
    await routeAfterLogin(data.user.id);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.navy }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 16 }} keyboardShouldPersistTaps="handled">
        <View style={{ backgroundColor: C.white, borderRadius: 18, borderWidth: 2, borderColor: 'rgba(212,175,55,0.6)', overflow: 'hidden', maxWidth: 480, width: '100%', alignSelf: 'center' }}>
          <View style={{ backgroundColor: C.navy, paddingVertical: 24, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: C.gold, gap: 6 }}>
            <Logo size={80} />
            <Text style={{ color: C.gold, fontSize: 22, fontWeight: '700', marginTop: 6 }}>ውሉደ ያሬድ ዘ-ጃቴ</Text>
            <Text style={{ color: C.slate200, fontSize: 12, textAlign: 'center', paddingHorizontal: 12 }}>የጃቴ ቅድስት ኪዳነ ምሕረት ካቴድራል ዲያቆናት ማኅበር</Text>
          </View>

          <View style={{ padding: 20, gap: 16 }}>
            {!isSupabaseConfigured && (
              <Notice err="EXPO_PUBLIC_SUPABASE_URL እና EXPO_PUBLIC_SUPABASE_ANON_KEY በ mobile/.env ውስጥ አልተሞሉም።" />
            )}

            <View style={{ flexDirection: 'row', backgroundColor: C.slate100, padding: 4, borderRadius: 12 }}>
              {[
                { k: 'login', label: 'ግባ (Sign In)' },
                { k: 'signup', label: 'አዲስ አካውንት (Sign Up)' },
              ].map((t) => {
                const active = t.k === 'login' ? mode !== 'signup' : mode === 'signup';
                return (
                  <Pressable key={t.k} onPress={() => switchMode(t.k)} style={{ flex: 1, paddingVertical: 9, borderRadius: 9, backgroundColor: active ? C.navy : 'transparent', alignItems: 'center' }}>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: active ? C.gold : C.slate600 }}>{t.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            {mode !== 'forgot' && (
              <>
                <Button title="G  በGoogle ይቀጥሉ" variant="outline" onPress={handleGoogle} disabled={loading} style={{ borderWidth: 1, borderColor: C.slate300 }} textStyle={{ color: '#1e293b' }} />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ flex: 1, height: 1, backgroundColor: C.slate200 }} />
                  <Text style={{ fontSize: 12, color: C.slate400 }}>ወይም በኢሜይል</Text>
                  <View style={{ flex: 1, height: 1, backgroundColor: C.slate200 }} />
                </View>
              </>
            )}

            <Notice msg={message} err={error} />

            <View>
              <Label>ኢሜይል</Label>
              <Input
                value={email}
                onChangeText={setEmail}
                placeholder="name@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
              />
            </View>

            {mode !== 'forgot' && (
              <View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Label>የይለፍ ቃል</Label>
                  {mode === 'login' && (
                    <Pressable onPress={() => switchMode('forgot')}>
                      <Text style={{ fontSize: 12, fontWeight: '600', color: C.navy, textDecorationLine: 'underline' }}>የይለፍ ቃል ረሳሁ?</Text>
                    </Pressable>
                  )}
                </View>
                <PasswordInput value={password} onChangeText={setPassword} onSubmitEditing={onSubmit} />
              </View>
            )}

            <Button
              title={mode === 'forgot' ? 'የመቀየሪያ ሊንክ ላክ' : mode === 'login' ? 'ግባ' : 'አካውንት ፍጠር'}
              onPress={onSubmit}
              loading={loading}
            />

            {mode === 'forgot' && (
              <Pressable onPress={() => switchMode('login')}>
                <Text style={{ textAlign: 'center', fontSize: 12, fontWeight: '600', color: C.slate600, textDecorationLine: 'underline' }}>← ወደ መግቢያ ተመለስ</Text>
              </Pressable>
            )}

            <Text style={{ textAlign: 'center', fontSize: 12, color: C.slate500 }}>
              አዲስ አባል ነዎት?{' '}
              <Link href="/register" style={{ color: C.navy, fontWeight: '600', textDecorationLine: 'underline' }}>
                የአባልነት ቅጽ ይሙሉ
              </Link>
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
