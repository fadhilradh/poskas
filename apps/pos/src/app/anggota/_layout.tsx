import { Redirect, Stack } from 'expo-router';

import { useSession } from '@/lib/session';

export default function MemberLayout() {
  const s = useSession();
  if (s.status === 'loading') return null;
  if (s.status !== 'member') return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
