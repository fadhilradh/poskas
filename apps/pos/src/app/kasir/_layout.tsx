import { Redirect, Stack } from 'expo-router';

import { CashierProvider } from '@/lib/cashier';
import { useSession } from '@/lib/session';

export default function KasirLayout() {
  const s = useSession();
  if (s.status === 'loading') return null;
  if (s.status !== 'device') return <Redirect href="/" />;
  return (
    <CashierProvider device={s.device}>
      <Stack screenOptions={{ headerShown: false }} />
    </CashierProvider>
  );
}
