import '../global.css';

import { PortalHost } from '@rn-primitives/portal';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { Stack } from 'expo-router';
import { ThemeProvider } from 'expo-router/react-navigation';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Toaster } from 'sonner-native';

import { Text } from '@/components/ui/text';

import { db } from '@/db/client';
import { NAV_THEME } from '@/lib/theme';
import { useAutoUpdate } from '@/lib/use-auto-update';
import migrations from '../../drizzle/migrations';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { success, error } = useMigrations(db, migrations);
  useAutoUpdate();

  useEffect(() => {
    if (success || error) SplashScreen.hideAsync();
  }, [success, error]);

  if (error) {
    // Pesan untuk kasir: tanpa kode error. Detail teknis dikirim ke Sentry (M1+).
    return (
      <View className="flex-1 justify-center gap-3 bg-background p-6">
        <Text variant="h3">Aplikasi belum bisa dibuka</Text>
        <Text className="text-lg">Tutup aplikasi lalu buka lagi. Bila masih begini, hubungi pemilik.</Text>
        {__DEV__ && <Text className="text-sm text-destructive">{error.message}</Text>}
      </View>
    );
  }
  if (!success) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={NAV_THEME}>
        <Stack screenOptions={{ headerShown: false }} />
        <PortalHost />
        <Toaster theme="light" position="bottom-center" richColors closeButton duration={3000} />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
