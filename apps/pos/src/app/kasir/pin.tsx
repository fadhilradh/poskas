import { verifyPin } from '@poskas/core';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Delete } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LoadingButton } from '@/components/loading-button';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useCashier } from '@/lib/cashier';
import { readCashiers } from '@/lib/cashiers';
import { THEME } from '@/lib/theme';
import { ShownError, useAction } from '@/lib/use-action';
import { cn } from '@/lib/utils';

const MAX = 6;
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'] as const;

export default function EnterPin() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { device, setCashier } = useCashier();
  const person = readCashiers(device.id)?.find((c) => c.id === id) ?? null;
  const [pin, setPin] = useState('');

  const check = useAction(
    async () => {
      if (!person) throw new ShownError('Kasir tidak ditemukan. Kembali dan pilih lagi.');
      const ok = await verifyPin(pin, person.pinHash);
      if (!ok) {
        setPin('');
        throw new ShownError('PIN salah.');
      }
      setCashier({ id: person.id, name: person.name });
      router.replace('/kasir/jual');
    },
    { success: 'Berhasil masuk.' },
  );

  const press = (k: (typeof KEYS)[number]) => {
    if (check.pending || !k) return;
    setPin((p) => (k === 'del' ? p.slice(0, -1) : p.length < MAX ? p + k : p));
  };

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="w-full max-w-sm flex-1 self-center">
        <View className="flex-row items-center gap-1 px-2 pt-2">
          <Button variant="ghost" size="icon" onPress={() => router.back()} accessibilityLabel="Kembali">
            <ArrowLeft size={22} color={THEME.foreground} />
          </Button>
          <Text variant="h3">{person?.name ?? 'Kasir'}</Text>
        </View>

        <View className="flex-1 justify-center gap-8 px-6">
          <View className="items-center gap-3">
            <Text className="text-muted-foreground">PIN</Text>
            <View className="h-6 flex-row gap-3" accessibilityLabel={`${pin.length} angka diketik`}>
              {Array.from({ length: Math.max(4, pin.length) }, (_, i) => (
                <View key={i} className={cn('size-4 rounded-full', i < pin.length ? 'bg-foreground' : 'border border-border')} />
              ))}
            </View>
          </View>

          <View className="flex-row flex-wrap">
            {KEYS.map((k, i) => (
              <View key={i} className="w-1/3 p-1.5">
                {k ? (
                  <Pressable
                    onPress={() => press(k)}
                    accessibilityRole="button"
                    accessibilityLabel={k === 'del' ? 'Hapus' : k}
                    className="h-16 items-center justify-center rounded-xl bg-secondary active:bg-accent"
                  >
                    {k === 'del' ? <Delete size={24} color={THEME.foreground} /> : <Text className="text-2xl font-semibold">{k}</Text>}
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>
        </View>

        <View className="gap-2 border-t border-border p-4">
          <LoadingButton
            size="lg"
            className="h-14"
            disabled={pin.length < 4}
            loading={check.pending}
            loadingText="Memeriksa..."
            onPress={() => check.run()}
          >
            <Text className="text-lg">Masuk</Text>
          </LoadingButton>
        </View>
      </View>
    </SafeAreaView>
  );
}
