import { useState } from 'react';
import { ImageBackground, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { api, isApiConfigured, isStaffRole, API_URL } from '../lib/api';
import { useAuth } from '../lib/auth';
import { IS_ADMIN_APP } from '../lib/variant';
import { C } from '../lib/theme';
import { Button, Input, Label, Notice, PasswordInput } from '../components/ui';

const PATTERN = require('../../assets/brand/pattern-gold.jpg');
const BADGE = require('../../assets/splash-icon.png');

// የአስተዳዳሪ መግቢያ፡ የተጠቃሚ ስም እና የይለፍ ቃሉ በሰርቨሩ .env ውስጥ (ADMIN_USERNAME, ADMIN_PASSWORD) ናቸው።
// መመዝገብ (sign up) ወይም በGoogle መግባት የለም። የአባላት አፑ መግባት አያስፈልገውም።
export default function LoginScreen() {
  const router = useRouter();
  const { session, member, refreshMember } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!IS_ADMIN_APP) return <Redirect href="/" />;
  if (session && isStaffRole(member?.role)) return <Redirect href="/admin" />;

  async function onSubmit() {
    setError('');
    if (!username.trim() || !password) return setError('የተጠቃሚ ስም እና የይለፍ ቃል ያስገቡ።');
    setLoading(true);
    const { error: e } = await api.auth.signInAdmin({ username: username.trim(), password });
    if (e) {
      setLoading(false);
      if (e.status === 0 || /network|fetch/i.test(e.message || ''))
        return setError(`ሰርቨሩን (${API_URL}) ማግኘት አልተቻለም። ኮምፒውተሩ መብራቱን እና ስልኩ በአንድ Wi-Fi ላይ መሆኑን ያረጋግጡ።`);
      return setError(e.message || 'መግባት አልተቻለም።');
    }
    await refreshMember();
    setLoading(false);
    router.replace('/admin');
  }

  return (
    <ImageBackground source={PATTERN} resizeMode="repeat" style={{ flex: 1, backgroundColor: C.navy }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 20 }} keyboardShouldPersistTaps="handled">
          <View style={{ backgroundColor: C.white, borderRadius: 20, borderWidth: 2, borderColor: C.gold, overflow: 'hidden' }}>
            <View style={{ backgroundColor: C.navy, alignItems: 'center', paddingVertical: 22, gap: 6, borderBottomWidth: 2, borderBottomColor: C.gold }}>
              <Image source={BADGE} style={{ width: 120, height: 120 }} contentFit="contain" />
              <Text style={{ color: C.gold, fontSize: 18, fontWeight: '800' }}>የአስተዳዳሪ መግቢያ</Text>
              <Text style={{ color: C.slate200, fontSize: 11 }}>ውሉደ ያሬድ ዘ-ጃቴ • Admin</Text>
            </View>
            <View style={{ padding: 20, gap: 12 }}>
              {!isApiConfigured && <Notice err="EXPO_PUBLIC_API_URL (የድረ-ገጹ አድራሻ) አልተሞላም፤ mobile/.env.local ወይም eas.json ይመልከቱ።" />}
              <Notice err={error} />
              <View>
                <Label>የተጠቃሚ ስም (Username)</Label>
                <Input value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} placeholder="admin" />
              </View>
              <View>
                <Label>የይለፍ ቃል (Password)</Label>
                <PasswordInput value={password} onChangeText={setPassword} onSubmitEditing={onSubmit} />
              </View>
              <Button title={loading ? 'በመግባት ላይ...' : '🔐 ግባ'} onPress={onSubmit} loading={loading} />
              <Text style={{ fontSize: 11, color: C.slate500, textAlign: 'center' }}>
                የተጠቃሚ ስሙ እና የይለፍ ቃሉ በሰርቨሩ .env ፋይል ውስጥ ናቸው (ADMIN_USERNAME, ADMIN_PASSWORD)።
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
}
