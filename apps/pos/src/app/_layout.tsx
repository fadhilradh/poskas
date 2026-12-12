import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import migrations from '../../drizzle/migrations';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { success, error } = useMigrations(db, migrations);

  useEffect(() => {
    if (success || error) SplashScreen.hideAsync();
  }, [success, error]);

  if (error) {
    // Pesan untuk kasir: tanpa kode error. Detail teknis dikirim ke Sentry (M1+).
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Aplikasi belum bisa dibuka</Text>
        <Text style={styles.body}>Tutup aplikasi lalu buka lagi. Bila masih begini, hubungi pemilik.</Text>
        {__DEV__ && <Text style={styles.dev}>{error.message}</Text>}
      </View>
    );
  }
  if (!success) return null;

  return <Stack screenOptions={{ headerShown: false }} />;
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: '#fff' },
  title: { fontSize: 24, fontWeight: '700', color: '#111' },
  body: { fontSize: 18, color: '#333' },
  dev: { fontSize: 14, color: '#b91c1c' },
});
