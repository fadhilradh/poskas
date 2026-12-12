import { Redirect } from 'expo-router';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LoadingButton } from '@/components/loading-button';
import { Text } from '@/components/ui/text';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { useAction } from '@/lib/use-action';

export default function Start() {
  const s = useSession();
  if (s.status === 'loading') return null;
  if (s.status === 'signedOut') return <Redirect href="/masuk" />;
  if (s.status === 'member') return <Redirect href="/anggota" />;
  if (s.status === 'device') return <Redirect href="/kasir" />;
  return <Unsupported />;
}

function Unsupported() {
  const signOut = useAction(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, { success: 'Sudah keluar.' });
  return (
    <SafeAreaView className="flex-1 items-center justify-center bg-background p-6">
      <View className="w-full max-w-sm gap-4">
        <Text variant="h3" className="text-center">Akun ini tidak bisa dipakai di HP</Text>
        <Text className="text-center text-muted-foreground">Akun atau HP ini nonaktif. Hubungi admin.</Text>
        <LoadingButton variant="outline" loading={signOut.pending} onPress={() => signOut.run()}>Keluar</LoadingButton>
      </View>
    </SafeAreaView>
  );
}
