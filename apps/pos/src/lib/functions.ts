import { FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';
import { ShownError } from '@/lib/use-action';

/** Panggil Edge Function; pesan error dari server (`{ error }`) dilempar sebagai ShownError. */
export async function invokeFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(name, { body });
  if (error instanceof FunctionsHttpError) {
    const payload = await error.context.json().catch(() => null);
    throw new ShownError(typeof payload?.error === 'string' ? payload.error : 'Gagal. Coba lagi.');
  }
  if (error) throw error;
  return data as T;
}
