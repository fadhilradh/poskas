import { formatRupiah } from '@poskas/core';
import { count, eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { db, schema } from '@/db/client';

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
    <SafeAreaView style={styles.screen}>
      <View style={styles.card}>
        <Text style={styles.check}>✓</Text>
        <Text style={styles.title}>Kasir siap</Text>
        <Text style={styles.body}>Data tersimpan di HP ini.</Text>
      </View>
      <View style={styles.rows}>
        <Row label="App dibuka" value={`${opened[0]?.value ?? '-'} kali`} />
        <Row label="Catatan belum terkirim" value={String(pending[0]?.n ?? 0)} />
        <Row label="Contoh uang" value={formatRupiah(87000)} />
      </View>
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f6f7f6', padding: 20, gap: 20 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 24, alignItems: 'center', gap: 6 },
  check: { fontSize: 56, color: '#16a34a' },
  title: { fontSize: 28, fontWeight: '700', color: '#111' },
  body: { fontSize: 18, color: '#444' },
  rows: { backgroundColor: '#fff', borderRadius: 16, paddingHorizontal: 20 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#eee' },
  label: { fontSize: 18, color: '#444' },
  value: { fontSize: 18, fontWeight: '700', color: '#111' },
});
