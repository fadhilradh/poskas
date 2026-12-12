import { errorDetail, isNetworkError } from '@poskas/core';
import { isValidUsername, normalizeUsername, usernameToEmail } from '@poskas/core';
import { Link, Redirect } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LoadingButton } from '@/components/loading-button';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { useAction } from '@/lib/use-action';

export default function SignIn() {
  const s = useSession();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const valid = isValidUsername(normalizeUsername(username)) && password.length > 0;

  const signIn = useAction(
    async () => {
      const { error } = await supabase.auth.signInWithPassword({ email: usernameToEmail(username), password });
      if (error) throw error;
    },
    {
      success: 'Berhasil masuk.',
      error: (e) =>
        e instanceof Error && /invalid login/i.test(e.message)
          ? 'Username atau password salah.'
          : isNetworkError(e)
            ? `Tidak ada internet. Coba lagi. (${errorDetail(e)})`
            : `Gagal masuk: ${errorDetail(e)}`,
    },
  );

  if (s.status === 'member') return <Redirect href="/anggota" />;
  if (s.status === 'device') return <Redirect href="/kasir" />;
  if (s.status === 'unsupported') return <Redirect href="/" />;

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerClassName="flex-grow items-center justify-center p-6" keyboardShouldPersistTaps="handled">
          <View className="w-full max-w-sm gap-5">
            <Text variant="h2" className="border-b-0 text-center">Masuk</Text>
            <View className="gap-2">
              <Label nativeID="username">Username</Label>
              <Input
                aria-labelledby="username" value={username} onChangeText={setUsername}
                autoCapitalize="none" autoCorrect={false} autoComplete="username" textContentType="username"
                returnKeyType="next" onSubmitEditing={() => passwordRef.current?.focus()}
                className="h-12 text-lg"
              />
            </View>
            <View className="gap-2">
              <Label nativeID="password">Password</Label>
              <Input
                ref={passwordRef} aria-labelledby="password" value={password} onChangeText={setPassword}
                secureTextEntry autoComplete="current-password" textContentType="password"
                returnKeyType="go" onSubmitEditing={() => valid && signIn.run()}
                className="h-12 text-lg"
              />
            </View>
            <LoadingButton size="lg" className="h-12" disabled={!valid} loading={signIn.pending} onPress={() => signIn.run()}>
              Masuk
            </LoadingButton>
            <Link href="/daftar-hp" asChild>
              <Button variant="link">
                <Text>Daftarkan HP kasir</Text>
              </Button>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
