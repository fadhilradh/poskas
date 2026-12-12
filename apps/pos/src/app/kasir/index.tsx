import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { useCashier } from '@/lib/cashier';
import { loadCashiers, readCashiers, type CashierRow } from '@/lib/cashiers';
import { THEME } from '@/lib/theme';

/** Pilih nama kasir (sekali per giliran), lalu PIN. */
export default function PickCashier() {
  const { device, cashier } = useCashier();
  const { width } = useWindowDimensions();
  const [list, setList] = useState<CashierRow[] | null>(() => readCashiers(device.id));
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      loadCashiers(device.id)
        .then((rows) => alive && (setList(rows), setFailed(false)))
        .catch(() => alive && setFailed(true));
      return () => {
        alive = false;
      };
    }, [device.id]),
  );

  if (cashier) return <Redirect href="/kasir/jual" />;

  const columns = width >= 900 ? 4 : width >= 600 ? 3 : 2;

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="w-full max-w-4xl flex-1 self-center">
        <View className="flex-row items-center justify-between px-5 pt-4">
          <Text variant="h3">Siapa yang jaga kasir?</Text>
          <Text className="text-muted-foreground">{device.name}</Text>
        </View>
        {list === null ? (
          failed ? (
            <Text className="mt-10 text-center text-muted-foreground">Gagal memuat. Periksa internet.</Text>
          ) : (
            <ActivityIndicator className="mt-10" color={THEME.primary} />
          )
        ) : list.length === 0 ? (
          <Text className="mt-10 px-5 text-center text-muted-foreground">
            Belum ada kasir dengan PIN. Minta admin menambah kasir di dashboard.
          </Text>
        ) : (
          <ScrollView contentContainerClassName="flex-row flex-wrap p-3">
            {list.map((c) => (
              <View key={c.id} style={{ width: `${100 / columns}%` }} className="p-2">
                <Pressable
                  onPress={() => router.push({ pathname: '/kasir/pin', params: { id: c.id } })}
                  className="items-center gap-3 rounded-xl border border-border bg-card py-6 active:bg-accent"
                  accessibilityRole="button"
                >
                  <View className="size-16 items-center justify-center rounded-full bg-primary">
                    <Text className="text-2xl font-bold text-primary-foreground">{c.name.slice(0, 1).toUpperCase()}</Text>
                  </View>
                  <Text className="text-lg font-medium" numberOfLines={1}>
                    {c.name}
                  </Text>
                </Pressable>
              </View>
            ))}
          </ScrollView>
        )}
      </View>
    </SafeAreaView>
  );
}
