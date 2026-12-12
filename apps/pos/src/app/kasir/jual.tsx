import { formatRupiah, uuidv7 } from '@poskas/core';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LoadingButton } from '@/components/loading-button';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { useCashier } from '@/lib/cashier';
import { supabase } from '@/lib/supabase';
import { THEME } from '@/lib/theme';
import { useAction } from '@/lib/use-action';
import { cn } from '@/lib/utils';
import { timeWib, todayWib } from '@/lib/wib';

/**
 * Kasir tahap sementara (keputusan user 2026-12-12): tanpa menu.
 * Kasir mengetik total bon, memilih Tunai atau QRIS, lalu Kirim. Menu, meja, keranjang menyusul.
 */
type Method = 'cash' | 'qris';
type Sale = { id: string; no: string; amount: number; paidAt: string; method: Method | null };

const METHODS: { value: Method; label: string }[] = [
  { value: 'cash', label: 'Tunai' },
  { value: 'qris', label: 'QRIS' },
];
const MAX_AMOUNT = 999_999_999;
const parseAmount = (t: string) => Math.min(Number(t.replace(/\D/g, '') || 0), MAX_AMOUNT);

export default function Sell() {
  const { device, cashier, setCashier } = useCashier();
  const { width } = useWindowDimensions();
  const wide = width >= 768;
  // undefined = memuat, null = kasir belum dibuka hari ini
  const [sessionId, setSessionId] = useState<string | null | undefined>(undefined);
  const [sales, setSales] = useState<Sale[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    const today = todayWib();
    const [ses, ord] = await Promise.all([
      supabase
        .from('cash_sessions')
        .select('id')
        .eq('device_id', device.id)
        .eq('business_date', today)
        .is('closed_at', null)
        .is('deleted_at', null)
        .order('opened_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('orders')
        .select('id, order_no, net_total, paid_at, payments(method)')
        .eq('device_id', device.id)
        .eq('business_date', today)
        .eq('status', 'paid')
        .is('deleted_at', null)
        .order('paid_at', { ascending: false })
        .limit(200),
    ]);
    if (ses.error || ord.error) return setFailed(true);
    setSessionId(ses.data?.id ?? null);
    setSales(
      (ord.data ?? []).map((o) => ({
        id: o.id,
        no: o.order_no,
        amount: Number(o.net_total),
        paidAt: o.paid_at ?? '',
        method: ((o.payments as { method: Method }[] | null)?.[0]?.method ?? null),
      })),
    );
  }, [device.id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!cashier) return <Redirect href="/kasir" />;

  const changeCashier = () => {
    setCashier(null);
    router.replace('/kasir');
  };

  const header = (
    <View className="flex-row items-center justify-between gap-2 border-b border-border px-4 py-3">
      <View className="shrink">
        <Text variant="h4" numberOfLines={1}>
          {cashier.name}
        </Text>
        <Text className="text-sm text-muted-foreground" numberOfLines={1}>
          {device.name}
        </Text>
      </View>
      <Button variant="outline" size="sm" onPress={changeCashier}>
        <Text>Ganti kasir</Text>
      </Button>
    </View>
  );

  let body;
  if (sessionId === undefined) {
    body = failed ? (
      <Pressable onPress={() => void load()} className="mt-10 items-center gap-1">
        <Text className="text-muted-foreground">Gagal memuat. Periksa internet.</Text>
        <Text className="font-medium text-primary">Coba lagi</Text>
      </Pressable>
    ) : (
      <ActivityIndicator className="mt-10" color={THEME.primary} />
    );
  } else if (sessionId === null) {
    body = <OpenRegister onOpened={setSessionId} />;
  } else {
    const list = <SalesList sales={sales ?? []} />;
    body = wide ? (
      <View className="flex-1 flex-row">
        <View className="w-[420px] border-r border-border">
          <SaleForm sessionId={sessionId} onSaved={load} />
        </View>
        <ScrollView className="flex-1" contentContainerClassName="p-5">
          {list}
        </ScrollView>
      </View>
    ) : (
      <SaleForm sessionId={sessionId} onSaved={load}>
        {list}
      </SaleForm>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View className={cn('w-full flex-1 self-center', wide ? 'max-w-6xl' : 'max-w-xl')}>
          {header}
          {body}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function OpenRegister({ onOpened }: { onOpened: (id: string) => void }) {
  const { device, cashier } = useCashier();
  const [cash, setCash] = useState(0);
  const [touched, setTouched] = useState(false);

  const open = useAction(
    async () => {
      if (!cashier) return;
      const id = uuidv7();
      const { error } = await supabase.from('cash_sessions').insert({
        id,
        outlet_id: device.outletId,
        device_id: device.id,
        business_date: todayWib(),
        opened_by: cashier.id,
        opened_at: new Date().toISOString(),
        opening_cash: cash,
      });
      if (error) throw error;
      onOpened(id);
    },
    { success: 'Kasir dibuka.' },
  );

  return (
    <View className="flex-1">
      <ScrollView className="flex-1" contentContainerClassName="gap-6 p-5" keyboardShouldPersistTaps="handled">
        <Text variant="h3">Buka kasir</Text>
        <View className="gap-2">
          <Label nativeID="opening">Uang modal di laci</Label>
          <Input
            aria-labelledby="opening"
            keyboardType="number-pad"
            placeholder="0"
            value={touched ? formatRupiah(cash) : ''}
            onChangeText={(t) => {
              setTouched(t.replace(/\D/g, '') !== '');
              setCash(parseAmount(t));
            }}
            className="h-16 text-3xl font-bold"
            autoFocus
          />
        </View>
      </ScrollView>
      <View className="gap-2 border-t border-border bg-background p-4">
        {!touched && <Text className="text-center text-sm text-muted-foreground">Isi uang modal (boleh 0) untuk membuka kasir.</Text>}
        <LoadingButton size="lg" className="h-14" disabled={!touched} loading={open.pending} loadingText="Membuka..." onPress={() => open.run()}>
          <Text className="text-lg">Buka kasir</Text>
        </LoadingButton>
      </View>
    </View>
  );
}

function SaleForm({ sessionId, onSaved, children }: { sessionId: string; onSaved: () => Promise<void>; children?: React.ReactNode }) {
  const { cashier } = useCashier();
  const [amount, setAmount] = useState(0);
  const [method, setMethod] = useState<Method>('cash');
  // Id dibuat sekali per penjualan: kirim ulang setelah gagal jaringan tidak membuat bon dobel.
  const pendingId = useRef<string | null>(null);
  const valid = amount > 0;

  const send = useAction(
    async () => {
      if (!cashier || !valid) return;
      pendingId.current ??= uuidv7();
      const { error } = await supabase.rpc('quick_sale', {
        p_id: pendingId.current,
        p_session: sessionId,
        p_amount: amount,
        p_method: method,
        p_cashier: cashier.id,
        p_paid_at: new Date().toISOString(),
      });
      if (error) throw error;
      pendingId.current = null;
      setAmount(0);
      setMethod('cash');
      await onSaved();
    },
    { success: 'Penjualan terkirim.' },
  );

  return (
    <View className="flex-1">
      <ScrollView className="flex-1" contentContainerClassName="gap-6 p-5" keyboardShouldPersistTaps="handled">
        <View className="gap-2">
          <Label nativeID="total">Total</Label>
          <Input
            aria-labelledby="total"
            keyboardType="number-pad"
            placeholder="Rp 0"
            value={amount ? formatRupiah(amount) : ''}
            onChangeText={(t) => {
              setAmount(parseAmount(t));
              pendingId.current = null;
            }}
            className="h-16 text-3xl font-bold"
          />
        </View>

        <View className="gap-2">
          <Label>Bayar pakai</Label>
          <View className="flex-row gap-2" accessibilityRole="radiogroup">
            {METHODS.map((m) => {
              const active = m.value === method;
              return (
                <Pressable
                  key={m.value}
                  onPress={() => {
                    setMethod(m.value);
                    pendingId.current = null;
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  className={cn(
                    'h-14 flex-1 items-center justify-center rounded-lg border',
                    active ? 'border-primary bg-primary' : 'border-border bg-background',
                  )}
                >
                  <Text className={cn('text-lg font-medium', active ? 'text-primary-foreground' : 'text-foreground')}>{m.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {children}
      </ScrollView>

      <View className="gap-2 border-t border-border bg-background p-4">
        {!valid && <Text className="text-center text-sm text-muted-foreground">Isi semua yang wajib untuk mengirim.</Text>}
        <LoadingButton size="lg" className="h-14" disabled={!valid} loading={send.pending} loadingText="Mengirim..." onPress={() => send.run()}>
          <Text className="text-lg">Kirim</Text>
        </LoadingButton>
      </View>
    </View>
  );
}

function SalesList({ sales }: { sales: Sale[] }) {
  const total = sales.reduce((s, x) => s + x.amount, 0);
  return (
    <View className="gap-3">
      <View className="flex-row items-baseline justify-between">
        <Text variant="h4">Hari ini</Text>
        <Text className="font-semibold tabular-nums">
          {sales.length} bon · {formatRupiah(total)}
        </Text>
      </View>
      {sales.length === 0 ? (
        <Text className="text-muted-foreground">Belum ada penjualan.</Text>
      ) : (
        <View className="overflow-hidden rounded-xl border border-border bg-card">
          {sales.map((s, i) => (
            <View key={s.id} className={cn('flex-row items-center gap-3 px-4 py-3', i > 0 && 'border-t border-border')}>
              <Text className="w-16 font-mono font-medium">{s.no}</Text>
              <Text className="w-14 text-muted-foreground">{timeWib(s.paidAt)}</Text>
              <Text className="flex-1 text-muted-foreground">{s.method === 'qris' ? 'QRIS' : s.method === 'cash' ? 'Tunai' : ''}</Text>
              <Text className="font-semibold tabular-nums">{formatRupiah(s.amount)}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
