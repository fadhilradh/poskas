import { formatRupiah, uuidv7 } from '@poskas/core';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { ArrowLeft, Camera, ImageIcon, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LoadingButton } from '@/components/loading-button';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { THEME } from '@/lib/theme';
import { readBytes } from '@/lib/read-bytes';
import { cn } from '@/lib/utils';
import { useAction } from '@/lib/use-action';
import { todayWib } from '@/lib/wib';

type Source = { id: string; label: string };
type Photo = { uri: string; mimeType: string };

const SOURCE_LABEL: Record<string, string> = { cash_drawer: 'Cash', bank: 'Rekening' };

export default function NewExpense() {
  const s = useSession();
  const member = s.status === 'member' ? s.member : null;
  // Kategori "Lainnya" (wajib di DB); yang diketik user disimpan di kolom purpose.
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [sources, setSources] = useState<Source[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [amount, setAmount] = useState(0);
  const [purpose, setPurpose] = useState('');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<Photo | null>(null);

  async function loadOptions() {
    setLoadFailed(false);
    const [cat, accs] = await Promise.all([
      supabase.from('cash_categories').select('id').eq('type', 'out').eq('name', 'Lainnya').is('deleted_at', null).limit(1).maybeSingle(),
      supabase.from('money_accounts').select('id, kind').in('kind', ['cash_drawer', 'bank']).is('deleted_at', null).order('kind', { ascending: false }),
    ]);
    if (cat.error || accs.error || !cat.data) return setLoadFailed(true);
    const list = (accs.data ?? []).map((a) => ({ id: a.id, label: SOURCE_LABEL[a.kind] ?? a.kind }));
    setCategoryId(cat.data.id);
    setSources(list);
    setSourceId((cur) => cur ?? list[0]?.id ?? null);
  }
  useEffect(() => { loadOptions(); }, []);

  async function pick(from: 'camera' | 'library') {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6 };
    if (from === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return;
    }
    const res = from === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const asset = res.canceled ? null : res.assets[0];
    if (asset) setPhoto({ uri: asset.uri, mimeType: asset.mimeType ?? 'image/jpeg' });
  }

  const valid = !!member && !!categoryId && !!sourceId && amount > 0 && purpose.trim().length > 0 && !!photo;

  const save = useAction(
    async () => {
      if (!member || !categoryId || !sourceId || !photo) return;
      const id = uuidv7();
      let photoPath: string | null = null;
      if (photo) {
        const ext = photo.mimeType === 'image/png' ? 'png' : photo.mimeType === 'image/webp' ? 'webp' : 'jpg';
        photoPath = `${member.outletId}/${id}.${ext}`;
        const body = await readBytes(photo.uri);
        const up = await supabase.storage.from('nota').upload(photoPath, body, { contentType: photo.mimeType });
        if (up.error) throw up.error;
      }
      const { error } = await supabase.from('cash_entries').insert({
        id,
        outlet_id: member.outletId,
        business_date: todayWib(),
        type: 'out',
        category_id: categoryId,
        purpose: purpose.trim(),
        amount,
        from_account_id: sourceId,
        photo_path: photoPath,
        note: note.trim() || null,
        occurred_at: new Date().toISOString(),
        created_by: member.id,
      });
      if (error) throw error;
      router.back();
    },
    { success: 'Pengeluaran terkirim.' },
  );

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View className="w-full max-w-xl flex-1 self-center">
          <View className="flex-row items-center gap-1 px-2 pt-2">
            <Button variant="ghost" size="icon" onPress={() => router.back()} accessibilityLabel="Kembali">
              <ArrowLeft size={22} color={THEME.foreground} />
            </Button>
            <Text variant="h3">Catat pengeluaran</Text>
          </View>

          {sources === null ? (
            loadFailed ? (
              <Pressable onPress={loadOptions} className="mt-10 items-center gap-1">
                <Text className="text-muted-foreground">Gagal memuat. Periksa internet.</Text>
                <Text className="font-medium text-primary">Coba lagi</Text>
              </Pressable>
            ) : (
              <ActivityIndicator className="mt-10" color={THEME.primary} />
            )
          ) : (
            <>
              <ScrollView className="flex-1" contentContainerClassName="gap-6 p-5" keyboardShouldPersistTaps="handled">
                <View className="gap-2">
                  <Label nativeID="amount">Jumlah</Label>
                  <Input
                    aria-labelledby="amount" keyboardType="number-pad" placeholder="0"
                    value={amount ? formatRupiah(amount) : ''}
                    onChangeText={(t) => setAmount(Math.min(Number(t.replace(/\D/g, '') || 0), 999_999_999))}
                    className="h-14 text-2xl font-bold"
                  />
                </View>

                <View className="gap-2">
                  <Label nativeID="purpose">Untuk</Label>
                  <Input
                    aria-labelledby="purpose" value={purpose} onChangeText={setPurpose} maxLength={100}
                    placeholder="Contoh: belanja sayur" className="h-12 text-lg"
                  />
                </View>

                <View className="gap-2">
                  <Label>Uang dari</Label>
                  <View className="flex-row gap-2" accessibilityRole="radiogroup">
                    {sources.map((o) => {
                      const active = o.id === sourceId;
                      return (
                        <Pressable
                          key={o.id} onPress={() => setSourceId(o.id)}
                          accessibilityRole="radio" accessibilityState={{ checked: active }}
                          className={cn('h-12 flex-1 items-center justify-center rounded-lg border', active ? 'border-primary bg-primary' : 'border-border bg-background')}
                        >
                          <Text className={cn('text-base font-medium', active ? 'text-primary-foreground' : 'text-foreground')}>{o.label}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View className="gap-2">
                  <Label>Foto bukti</Label>
                  {photo ? (
                    <View className="relative self-start">
                      <Image source={{ uri: photo.uri }} style={{ width: 160, height: 200, borderRadius: 12 }} contentFit="cover" />
                      <Pressable
                        onPress={() => setPhoto(null)} accessibilityLabel="Hapus foto"
                        className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5"
                      >
                        <X size={16} color="white" />
                      </Pressable>
                    </View>
                  ) : (
                    <View className="flex-row gap-3">
                      <Button variant="outline" className="h-12 flex-1" onPress={() => pick('camera')}>
                        <Camera size={18} color={THEME.foreground} />
                        <Text>Foto</Text>
                      </Button>
                      <Button variant="outline" className="h-12 flex-1" onPress={() => pick('library')}>
                        <ImageIcon size={18} color={THEME.foreground} />
                        <Text>Galeri</Text>
                      </Button>
                    </View>
                  )}
                </View>

                <View className="gap-2">
                  <Label nativeID="note">Catatan (tidak wajib)</Label>
                  <Input aria-labelledby="note" value={note} onChangeText={setNote} maxLength={200} className="h-12" />
                </View>
              </ScrollView>

              <View className="gap-2 border-t border-border bg-background p-4">
                {!valid && <Text className="text-center text-sm text-muted-foreground">Isi semua yang wajib untuk mengirim.</Text>}
                <LoadingButton size="lg" className="h-14" disabled={!valid} loading={save.pending} loadingText="Mengirim..." onPress={() => save.run()}>
                  <Text className="text-lg">Kirim</Text>
                </LoadingButton>
              </View>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
