import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { Button } from '../components/ui';
import { C } from '../lib/theme';

export default function PendingScreen() {
  const router = useRouter();
  const { signOut, refreshMember } = useAuth();
  const [status, setStatus] = useState('pending');

  const check = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.replace('/login');
    const { data: m } = await supabase.from('members').select('status').eq('id', user.id).maybeSingle();
    if (!m) return router.replace('/register');
    if (m.status === 'approved') {
      await refreshMember();
      return router.replace('/');
    }
    setStatus(m.status);
  }, [router, refreshMember]);

  useEffect(() => {
    check();
  }, [check]);

  return (
    <View style={{ flex: 1, backgroundColor: C.amberBg, alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <View style={{ width: '100%', maxWidth: 380, backgroundColor: C.white, borderRadius: 14, padding: 24, gap: 14 }}>
        <Text style={{ fontSize: 20, fontWeight: '700', color: '#78350f', textAlign: 'center' }}>ውሉደ ያሬድ</Text>
        {status === 'rejected' ? (
          <Text style={{ color: C.red, textAlign: 'center' }}>ምዝገባዎ አልተፈቀደም። እባክዎ ማህበሩን ያነጋግሩ።</Text>
        ) : (
          <Text style={{ color: C.slate700, textAlign: 'center' }}>ምዝገባዎ ለማጽደቅ በመጠባበቅ ላይ ነው።</Text>
        )}
        <Button title="ሁኔታውን አድስ" onPress={check} style={{ backgroundColor: '#92400e', borderColor: '#92400e' }} textStyle={{ color: C.white }} />
        {status !== 'rejected' && <Button title="ወደ ዋና ገጽ ቀጥል" variant="outline" onPress={() => router.replace('/')} />}
        <Button
          title="ውጣ"
          variant="light"
          onPress={async () => {
            await signOut();
            router.replace('/login');
          }}
        />
      </View>
    </View>
  );
}
