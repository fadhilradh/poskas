import { CameraView, useCameraPermissions } from 'expo-camera';
import { Redirect, router } from 'expo-router';
import { ArrowLeft, QrCode } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LoadingButton } from '@/components/loading-button';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { invokeFunction } from '@/lib/functions';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { THEME } from '@/lib/theme';
import { useAction } from '@/lib/use-action';

const CODE_LENGTH = 8;
const normalize = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
const display = (c: string) => (c.length > 4 ? `${c.slice(0, 4)}-${c.slice(4)}` : c);

/** Tukar kode/QR dari dashboard (HP kasir → Tambah HP) dengan akun perangkat, lalu masuk. */
export default function RegisterDevice() {
  const s = useSession();
  const [code, setCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const scanned = useRef(false);

  const claim = useAction(
    async (value: string) => {
      const r = await invokeFunction<{ email: string; password: string }>('device_pair', { action: 'claim', code: value });
      const { error } = await supabase.auth.signInWithPassword({ email: r.email, password: r.password });
      if (error) throw error;
    },
    { success: 'HP terdaftar.' },
  );

  if (s.status === 'device') return <Redirect href="/kasir" />;
  if (s.status === 'member') return <Redirect href="/anggota" />;

  async function startScan() {
    const p = permission?.granted ? permission : await requestPermission();
    if (!p.granted) return;
    scanned.current = false;
    setScanning(true);
  }

  async function onScanned(data: string) {
    if (scanned.current) return;
    scanned.current = true;
    setScanning(false);
    const value = normalize(data);
    setCode(value);
    if (value.length === CODE_LENGTH) await claim.run(value);
  }

  const valid = code.length === CODE_LENGTH;

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View className="w-full max-w-md flex-1 self-center">
          <View className="flex-row items-center gap-1 px-2 pt-2">
            <Button variant="ghost" size="icon" onPress={() => router.back()} accessibilityLabel="Kembali">
              <ArrowLeft size={22} color={THEME.foreground} />
            </Button>
            <Text variant="h3">Daftarkan HP kasir</Text>
          </View>

          <ScrollView className="flex-1" contentContainerClassName="gap-6 p-5" keyboardShouldPersistTaps="handled">
            {scanning ? (
              <View className="gap-3">
                <View className="aspect-square w-full overflow-hidden rounded-xl bg-black">
                  <CameraView
                    style={{ flex: 1 }}
                    facing="back"
                    barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                    onBarcodeScanned={({ data }) => void onScanned(data)}
                  />
                </View>
                <Button variant="outline" onPress={() => setScanning(false)}>
                  <Text>Batal</Text>
                </Button>
              </View>
            ) : (
              <Button variant="outline" size="lg" className="h-14" onPress={() => void startScan()}>
                <QrCode size={20} color={THEME.foreground} />
                <Text>Pindai QR</Text>
              </Button>
            )}
            {permission && !permission.granted && !permission.canAskAgain && (
              <Text className="text-sm text-destructive">Izin kamera ditolak. Ketik kode di bawah, atau izinkan kamera di pengaturan HP.</Text>
            )}

            <View className="gap-2">
              <Label nativeID="code">Kode</Label>
              <Input
                aria-labelledby="code"
                value={display(code)}
                onChangeText={(t) => setCode(normalize(t))}
                placeholder="ABCD-EFGH"
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={CODE_LENGTH + 1}
                className="h-14 text-center font-mono text-2xl tracking-widest"
                returnKeyType="go"
                onSubmitEditing={() => valid && void claim.run(code)}
              />
            </View>
          </ScrollView>

          <View className="gap-2 border-t border-border bg-background p-4">
            {!valid && <Text className="text-center text-sm text-muted-foreground">Isi kode 8 huruf/angka dari admin.</Text>}
            <LoadingButton size="lg" className="h-14" disabled={!valid} loading={claim.pending} loadingText="Mendaftarkan..." onPress={() => claim.run(code)}>
              <Text className="text-lg">Daftarkan</Text>
            </LoadingButton>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
