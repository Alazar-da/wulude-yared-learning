import { createContext, createElement, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from './supabase';
import { loadCache, saveCache, clearAllCache } from './offlineCache';
import { unregisterPush } from './push';

const AuthContext = createContext(null);

// የገባውን ተጠቃሚ (session) እና የአባልነት መረጃውን (members ረድፍ) ለሁሉም ገጾች ያቀርባል።
// ኢንተርኔት ሲቋረጥ የተቀመጠው (cache) መረጃ ይታያል።
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [member, setMember] = useState(() => loadCache('home_member', null));
  const [loading, setLoading] = useState(true);
  const [memberChecked, setMemberChecked] = useState(false);
  // አባልነት ቅጽ ያልሞላ (ከሰርቨሩ በእርግጠኝነት የተረጋገጠ) ተጠቃሚ
  const [memberMissing, setMemberMissing] = useState(false);

  const refreshMember = useCallback(async (userId) => {
    if (!userId) {
      setMember(null);
      setMemberChecked(true);
      return null;
    }
    try {
      const { data: m, error } = await supabase
        .from('members')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      if (error) throw error;
      setMember(m || null);
      setMemberMissing(!m);
      if (m) saveCache('home_member', m);
      setMemberChecked(true);
      return m;
    } catch {
      // Offline ወይም የኔትወርክ ችግር — የተቀመጠው ይቀጥላል
      setMemberChecked(true);
      return loadCache('home_member', null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      setSession(data.session);
      if (data.session) await refreshMember(data.session.user.id);
      else setMemberChecked(true);
      if (active) setLoading(false);
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        // Supabase በcallback ውስጥ ቀጥታ ጥያቄ ማድረግን አይመክርም (deadlock) — ትንሽ እናዘገየዋለን
        setTimeout(() => refreshMember(s?.user?.id), 0);
      }
      if (event === 'SIGNED_OUT') {
        setMember(null);
        setMemberMissing(false);
      }
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [refreshMember]);

  const signOut = useCallback(async () => {
    await unregisterPush();
    clearAllCache();
    setMember(null);
    await supabase.auth.signOut();
  }, []);

  const value = {
    session,
    user: session?.user || null,
    member,
    setMember: (m) => {
      setMember(m);
      if (m) saveCache('home_member', m);
    },
    loading,
    memberChecked,
    memberMissing,
    refreshMember: () => refreshMember(session?.user?.id),
    signOut,
  };

  return createElement(AuthContext.Provider, { value }, children);
}

export function useAuth() {
  return useContext(AuthContext);
}
