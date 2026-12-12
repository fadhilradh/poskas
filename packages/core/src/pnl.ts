import type { PnlGroup, Rupiah } from './types';

export interface PnlInput {
  /** Penjualan bersih (net_total bon lunas, sudah dipotong komisi ojol). */
  netSales: Rupiah;
  /** Total uang masuk/keluar non-penjualan per kelompok laba rugi. */
  byGroup: Partial<Record<PnlGroup, Rupiah>>;
}

export interface PnlReport {
  revenue: Rupiah;
  cogs: Rupiah;
  grossProfit: Rupiah;
  opex: Rupiah;
  netProfit: Rupiah;
}

/** Laba rugi basis kas. Kelompok non_pnl (setor bank, modal, ambil pribadi) tidak ikut. */
export function profitAndLoss({ netSales, byGroup }: PnlInput): PnlReport {
  const revenue = netSales + (byGroup.other_income ?? 0);
  const cogs = byGroup.cogs ?? 0;
  const opex = byGroup.opex ?? 0;
  const grossProfit = revenue - cogs;
  return { revenue, cogs, grossProfit, opex, netProfit: grossProfit - opex };
}
