import { Redirect } from 'expo-router';
import { useAuth } from '../lib/auth';
import { STAFF_ROLES } from '../lib/supabase';
import Splash from './Splash';

// የአስተዳዳሪ ገጾችን ለሠራተኞች (staff) ብቻ ይከፍታል
export default function StaffGuard({ children, roles = STAFF_ROLES }) {
  const { session, member, loading } = useAuth();
  if (loading) return <Splash />;
  if (!session) return <Redirect href="/login" />;
  if (!roles.includes(member?.role)) return <Redirect href="/" />;
  return children;
}
