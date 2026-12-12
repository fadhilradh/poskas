import '@/lib/polyfills';
import '../global.css';

import { PortalHost } from '@rn-primitives/portal';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { Stack } from 'expo-router';
import { ThemeProvider } from 'expo-router/react-navigation';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Toaster } from 'sonner-native';

import { Text } from '@/components/ui/text';

import { db, dbReady } from '@/db/client';
import { NAV_THEME } from '@/lib/theme';
import { SessionProvider } from '@/lib/session';
import { useAutoUpdate } from '@/lib/use-auto-update';
import migrations from '../../drizzle/migrations';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [openError, setOpenError] = useState<Error | null>(null);
  useAutoUpdate();

  useEffect(() => {
    dbReady.then(() => setReady(true), (e: unknown) => setOpenError(e instanceof Error ? e : new Error(String(e))));
  }, []);

  if (openError) return <OpenError error={openError} />;
  if (!ready) return null;
  return <Migrated />;
}

function Migrated() {
  const { success, error } = useMigrations(db, migrations);

  useEffect(() => {
    if (success || error) SplashScreen.hideAsync();
  }, [success, error]);

  if (error) return <OpenError error={error} />;
  if (!success) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={NAV_THEME}>
        <SessionProvider>
          <Stack screenOptions={{ headerShown: false }} />
        </SessionProvider>
        <PortalHost />
        <Toaster theme="light" position="top-center" richColors closeButton duration={3000} />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

function OpenError({ error }: { error: Error }) {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  // Detail error selalu tampil agar mudah dilacak (keputusan user 12 Des 2026).
  return (
    <View className="flex-1 justify-center gap-3 bg-background p-6">
      <Text variant="h3">Aplikasi belum bisa dibuka</Text>
      <Text className="text-lg">Tutup aplikasi lalu buka lagi. Bila masih begini, hubungi pemilik.</Text>
      <Text className="text-sm text-destructive">{error.message}</Text>
    </View>
  );
}
