import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { toast } from 'sonner-native';
import { errorDetail, isNetworkError } from '@poskas/core';

/**
 * Pola wajib untuk setiap tombol yang memanggil API/database (sama dengan dashboard):
 * 1. tombol dinonaktifkan + tampil loading (`pending`),
 * 2. snackbar berhasil (atau gagal),
 * 3. baru tombol aktif lagi.
 * Klik ganda saat masih berjalan diabaikan (dijaga ref, bukan hanya state).
 *
 * `fn` harus melempar error bila gagal; untuk hasil supabase pakai `unwrap()`.
 */
export function useAction<A extends unknown[], R>(
  fn: (...args: A) => Promise<R>,
  messages: { success: string; error?: string | ((e: unknown) => string) }
) {
  const [pending, setPending] = useState(false);
  const running = useRef(false);
  const fnRef = useRef(fn);
  const msgRef = useRef(messages);
  useLayoutEffect(() => {
    fnRef.current = fn;
    msgRef.current = messages;
  });

  const run = useCallback(
    async (...args: A): Promise<{ ok: true; data: R } | { ok: false; error: unknown }> => {
      if (running.current) return { ok: false, error: new Error('Masih diproses') };
      running.current = true;
      setPending(true);
      try {
        const data = await fnRef.current(...args);
        toast.success(msgRef.current.success);
        return { ok: true, data };
      } catch (error) {
        const m = msgRef.current.error;
        toast.error(typeof m === 'function' ? m(error) : (m ?? errorText(error)));
        return { ok: false, error };
      } finally {
        running.current = false;
        setPending(false);
      }
    },
    []
  );

  return { run, pending };
}

/** Ubah hasil supabase `{ data, error }` menjadi nilai atau lemparan error. */
export function unwrap<R extends { data?: unknown; error: { message: string } | null }>(
  res: R
): Exclude<R['data'], undefined> {
  if (res.error) throw res.error;
  return res.data as Exclude<R['data'], undefined>;
}

/** Error yang pesannya aman ditampilkan apa adanya (mis. pesan dari Edge Function). */
export class ShownError extends Error {}

function errorText(e: unknown): string {
  if (e instanceof ShownError) return e.message;
  if (isNetworkError(e)) return `Tidak ada internet. Coba lagi. (${errorDetail(e)})`;
  // Tampilkan detail asli agar mudah dilacak (keputusan user 12 Des 2026).
  console.error(e);
  return `Gagal: ${errorDetail(e)}`;
}
