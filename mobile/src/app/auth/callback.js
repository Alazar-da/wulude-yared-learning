import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { createSessionFromUrl } from '../../lib/authLinks';
import { useAuth } from '../../lib/auth';
import { C } from '../../lib/theme';
import Splash from '../../components/Splash';

// ከኢሜይል ማረጋገጫ ሊንክ (wuludeyared://auth/callback?...) ሲመለሱ እዚህ ይገባል
export default function AuthCallback() {
  const router = useRouter();
  const url = Linking.useLinkingURL();
  const { refreshMember } = useAuth();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!url) return;
    (async () => {
      try {
        const { session } = await createSessionFromUrl(url);
        const s = session || (await supabase.auth.getSession()).data.session;
        if (!s) throw new Error('no session');
        const { data: m } = await supabase.from('members').select('id').eq('id', s.user.id).maybeSingle();
        if (!m) return router.replace('/register');
        await refreshMember();
        router.replace('/');
      } catch {
        setFailed(true);
        setTimeout(() => router.replace('/login'), 1800);
      }
    })();
  }, [url, router, refreshMember]);

  if (failed) {
    return (
      <View style={{ flex: 1, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text style={{ color: C.gold, textAlign: 'center' }}>መግባት አልተቻለም። ወደ መግቢያ ገጽ በመመለስ ላይ...</Text>
      </View>
    );
  }
  return <Splash />;
}
