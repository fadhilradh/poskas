import { formatRupiah } from '@poskas/core';
import { Link, useFocusEffect } from 'expo-router';
import { Camera, LogOut } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { THEME } from '@/lib/theme';
import { useAction } from '@/lib/use-action';
import { fmtWib } from '@/lib/wib';

type Entry = { id: string; amount: number; note: string | null; occurred_at: string; photo_path: string | null; category: string };

export default function MemberHome() {
  const s = useSession();
  const name = s.status === 'member' ? s.member.name : '';
  const memberId = s.status === 'member' ? s.member.id : '';
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('cash_entries')
      .select('id, amount, purpose, note, occurred_at, photo_path, cash_categories(name)')
      .eq('type', 'out')
      .eq('created_by', memberId)
      .is('deleted_at', null)
      .order('occurred_at', { ascending: false })
      .limit(50);
    if (error) return setFailed(true);
    setFailed(false);
    setEntries(
      (data ?? []).map((r) => ({
        id: r.id, amount: r.amount, note: r.note, occurred_at: r.occurred_at, photo_path: r.photo_path,
        category: r.purpose?.trim() || ((r.cash_categories as unknown as { name: string } | null)?.name ?? '-'),
      })),
    );
  }, [memberId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const signOut = useAction(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, { success: 'Sudah keluar.' });

  return (
    <SafeAreaView className="flex-1 bg-muted">
      <View className="w-full max-w-xl flex-1 self-center">
        <View className="flex-row items-center justify-between px-5 pb-2 pt-3">
          <Text variant="h3" numberOfLines={1} className="flex-1">{name}</Text>
          <Button variant="ghost" size="sm" disabled={signOut.pending} onPress={() => signOut.run()}>
            <LogOut size={16} color={THEME.mutedForeground} />
            <Text>Keluar</Text>
          </Button>
        </View>

        {entries === null ? (
          <View className="flex-1">
            {failed ? <Retry onPress={load} /> : <ActivityIndicator className="mt-10" color={THEME.primary} />}
          </View>
        ) : (
          <FlatList
            className="flex-1"
            data={entries}
            keyExtractor={(e) => e.id}
            contentContainerClassName="px-5 pb-8 gap-2"
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />
            }
            ListHeaderComponent={entries.length > 0 ? <Text className="pb-1 text-muted-foreground">Catatanku</Text> : undefined}
            ListEmptyComponent={<Text className="mt-10 text-center text-muted-foreground">Belum ada catatan.</Text>}
            renderItem={({ item }) => <EntryRow entry={item} />}
          />
        )}
        <View className="border-t border-border bg-background p-4">
          <Link href="/anggota/baru" asChild>
            <Button size="lg" className="h-14">
              <Camera size={20} color={THEME.primaryForeground} />
              <Text className="text-lg">Catat pengeluaran</Text>
            </Button>
          </Link>
        </View>
      </View>
    </SafeAreaView>
  );
}

function EntryRow({ entry }: { entry: Entry }) {
  return (
    <View className="flex-row items-center gap-3 rounded-xl bg-background px-4 py-3">
      <View className="flex-1 gap-0.5">
        <Text className="font-medium" numberOfLines={1}>{entry.category}</Text>
        <Text className="text-sm text-muted-foreground" numberOfLines={1}>
          {fmtWib(entry.occurred_at)}{entry.note ? ` · ${entry.note}` : ''}
        </Text>
      </View>
      <View className="items-end gap-0.5">
        <Text className="font-bold">{formatRupiah(entry.amount)}</Text>
        <Text className="text-xs text-muted-foreground">{entry.photo_path ? 'Ada foto' : 'Tanpa foto'}</Text>
      </View>
    </View>
  );
}

function Retry({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} className="mt-10 items-center gap-1">
      <Text className="text-muted-foreground">Gagal memuat. Periksa internet.</Text>
      <Text className="font-medium text-primary">Coba lagi</Text>
    </Pressable>
  );
}
