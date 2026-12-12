import { supabase } from '@/lib/supabase';

/** Kasir aktif yang sudah punya PIN. Disimpan di HP agar pilih nama + PIN tetap jalan saat offline. */
export type CashierRow = { id: string; name: string; pinHash: string };

const key = (deviceId: string) => `cashiers:${deviceId}`;

export function readCashiers(deviceId: string): CashierRow[] | null {
  try {
    const raw = localStorage.getItem(key(deviceId));
    return raw ? (JSON.parse(raw) as CashierRow[]) : null;
  } catch {
    return null;
  }
}

export async function loadCashiers(deviceId: string): Promise<CashierRow[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, name, pin_hash')
    .eq('role', 'cashier')
    .eq('active', true)
    .is('deleted_at', null)
    .not('pin_hash', 'is', null)
    .order('name');
  if (error) throw error;
  const rows = (data ?? []).map((r) => ({ id: r.id, name: r.name, pinHash: r.pin_hash as string }));
  localStorage.setItem(key(deviceId), JSON.stringify(rows));
  return rows;
}
