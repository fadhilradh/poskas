import { formatRupiah } from '@poskas/core';
import { count, eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card, CardContent } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { db, schema } from '@/db/client';
import { cn } from '@/lib/utils';

/** Layar sementara M0: bukti app terhubung ke SQLite. Diganti beranda meja di M1. */
export default function Home() {
  const { data: opened } = useLiveQuery(
    db.select().from(schema.meta).where(eq(schema.meta.key, 'open_count')),
  );
  const { data: pending } = useLiveQuery(db.select({ n: count() }).from(schema.outbox));

  useEffect(() => {
    // Tulis-baca nyata ke SQLite: hitung berapa kali app dibuka.
    db.insert(schema.meta)
      .values({ key: 'open_count', value: '1' })
      .onConflictDoUpdate({
        target: schema.meta.key,
        set: { value: String(Number(opened[0]?.value ?? 0) + 1) },
      })
      .run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <SafeAreaView className="flex-1 gap-4 bg-muted p-5">
      <Card className="items-center">
        <CardContent className="items-center gap-1">
          <Text className="text-6xl text-primary">✓</Text>
          <Text variant="h3">Kasir siap</Text>
        </CardContent>
      </Card>
      <Card className="py-0">
        <Row label="App dibuka" value={`${opened[0]?.value ?? '-'} kali`} />
        <Row label="Catatan belum terkirim" value={String(pending[0]?.n ?? 0)} />
        <Row label="Contoh uang" value={formatRupiah(87000)} last />
      </Card>
    </SafeAreaView>
  );
}

function Row({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View className={cn('flex-row justify-between px-5 py-4', !last && 'border-b border-border')}>
      <Text className="text-lg text-muted-foreground">{label}</Text>
      <Text className="text-lg font-bold">{value}</Text>
    </View>
  );
}
