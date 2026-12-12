import type { BasisPoints, Rupiah } from './types';

function assertRupiah(value: number, name: string): void {
  if (!Number.isSafeInteger(value)) throw new Error(`${name} harus rupiah bulat, dapat ${value}`);
}

export interface LineItem {
  qty: number;
  unitPrice: Rupiah;
  /** Item batal tidak dihitung. */
  cancelled?: boolean;
}

/** subtotal = Σ (qty × harga snapshot) item yang tidak dibatalkan. */
export function orderSubtotal(items: readonly LineItem[]): Rupiah {
  let total = 0;
  for (const it of items) {
    if (it.cancelled) continue;
    assertRupiah(it.unitPrice, 'unitPrice');
    if (!Number.isInteger(it.qty) || it.qty < 0) throw new Error(`qty tidak valid: ${it.qty}`);
    total += it.qty * it.unitPrice;
  }
  return total;
}

/** commission = subtotal × bp / 10000, dibulatkan ke rupiah terdekat (setengah ke atas). */
export function commission(subtotal: Rupiah, commissionBp: BasisPoints): Rupiah {
  assertRupiah(subtotal, 'subtotal');
  if (!Number.isInteger(commissionBp) || commissionBp < 0 || commissionBp > 10000) {
    throw new Error(`commission_bp tidak valid: ${commissionBp}`);
  }
  return Math.floor((subtotal * commissionBp + 5000) / 10000);
}

export interface OrderTotals {
  subtotal: Rupiah;
  commission: Rupiah;
  netTotal: Rupiah;
}

/** Total satu bon. Komisi hanya untuk channel ojol (bp > 0). */
export function orderTotals(items: readonly LineItem[], commissionBp: BasisPoints = 0): OrderTotals {
  const subtotal = orderSubtotal(items);
  const fee = commission(subtotal, commissionBp);
  return { subtotal, commission: fee, netTotal: subtotal - fee };
}

/** Kembalian bayar tunai; negatif berarti uang kurang. */
export function cashChange(total: Rupiah, received: Rupiah): Rupiah {
  assertRupiah(total, 'total');
  assertRupiah(received, 'received');
  return received - total;
}

export interface DrawerFlows {
  openingCash: Rupiah;
  cashSales: Rupiah;
  cashIn: Rupiah;
  cashOut: Rupiah;
  /** Setor dari laci ke rekening. */
  depositsOut: Rupiah;
}

/** Uang laci seharusnya dalam satu sesi kasir. */
export function expectedDrawerCash(f: DrawerFlows): Rupiah {
  for (const [k, v] of Object.entries(f)) assertRupiah(v, k);
  return f.openingCash + f.cashSales + f.cashIn - f.cashOut - f.depositsOut;
}

/** Selisih = uang dihitung − uang seharusnya. Positif = lebih, negatif = kurang. */
export function drawerDifference(counted: Rupiah, expected: Rupiah): Rupiah {
  assertRupiah(counted, 'counted');
  assertRupiah(expected, 'expected');
  return counted - expected;
}

/** Pecahan uang untuk hitung laci saat Tutup Kasir. */
export const DENOMINATIONS: readonly Rupiah[] = [
  100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100,
];

/** Total dari jumlah lembar/keping per pecahan, mis. { 100000: 3, 5000: 2 }. */
export function countDenominations(counts: Readonly<Record<number, number>>): Rupiah {
  let total = 0;
  for (const [denom, n] of Object.entries(counts)) {
    const d = Number(denom);
    if (!DENOMINATIONS.includes(d)) throw new Error(`Pecahan tidak dikenal: ${denom}`);
    if (!Number.isInteger(n) || n < 0) throw new Error(`Jumlah lembar tidak valid: ${n}`);
    total += d * n;
  }
  return total;
}

/** Format `Rp 25.000`: titik ribuan, tanpa desimal. */
export function formatRupiah(value: Rupiah): string {
  assertRupiah(value, 'value');
  const sign = value < 0 ? '-' : '';
  const digits = Math.abs(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}Rp ${digits}`;
}
