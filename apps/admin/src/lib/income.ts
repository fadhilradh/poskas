import { useQueryClient, useQuery } from '@tanstack/react-query'

import { supabase } from '@/lib/supabase'
import { ShownError, unwrap } from '@/lib/use-action'

/** Satu baris pemasukan: penjualan kasir (bon lunas) atau uang masuk lain. */
export type Income = {
  kind: 'sale' | 'entry'
  id: string
  name: string
  method: string | null
  createdBy: string | null
  at: string
  amount: number
}

const METHOD: Record<string, string> = { cash: 'Tunai', qris: 'QRIS', platform: 'Ojol' }

type OrderRaw = {
  id: string
  order_no: string
  net_total: number | string
  paid_at: string | null
  opened_at: string
  payments: { method: string; is_duplicate: boolean; deleted_at: string | null }[]
  cashier: { name: string } | null
}

type EntryRaw = {
  id: string
  amount: number | string
  purpose: string | null
  note: string | null
  occurred_at: string
  cash_categories: { name: string } | null
  profiles: { name: string } | null
}

/** Penjualan lunas + uang masuk (dari semua pengguna), terbaru dulu. */
export function useIncome(limit: number) {
  return useQuery({
    queryKey: ['income', limit],
    queryFn: async () => {
      const [orders, entries] = await Promise.all([
        supabase
          .from('orders')
          .select(
            'id, order_no, net_total, paid_at, opened_at, payments(method, is_duplicate, deleted_at), cashier:profiles!orders_created_by_fkey(name)',
          )
          .eq('status', 'paid')
          .is('deleted_at', null)
          .order('paid_at', { ascending: false })
          .limit(limit + 1),
        supabase
          .from('cash_entries')
          .select('id, amount, purpose, note, occurred_at, cash_categories(name), profiles(name)')
          .eq('type', 'in')
          .is('deleted_at', null)
          .order('occurred_at', { ascending: false })
          .limit(limit + 1),
      ])
      const sales = (unwrap(orders) as unknown as OrderRaw[]).map(
        (o): Income => {
          const pay = o.payments.find((p) => !p.is_duplicate && !p.deleted_at)
          return {
            kind: 'sale',
            id: o.id,
            name: `Penjualan ${o.order_no}`,
            method: pay ? (METHOD[pay.method] ?? pay.method) : null,
            createdBy: o.cashier?.name ?? null,
            at: o.paid_at ?? o.opened_at,
            amount: Number(o.net_total),
          }
        },
      )
      const others = (unwrap(entries) as unknown as EntryRaw[]).map(
        (e): Income => ({
          kind: 'entry',
          id: e.id,
          name: e.purpose?.trim() || e.note?.trim() || e.cash_categories?.name || 'Uang masuk',
          method: null,
          createdBy: e.profiles?.name ?? null,
          at: e.occurred_at,
          amount: Number(e.amount),
        }),
      )
      const all = [...sales, ...others].sort((a, b) => b.at.localeCompare(a.at))
      return { items: all.slice(0, limit), hasMore: all.length > limit }
    },
  })
}

/** Hapus pemasukan/pengeluaran: bon lunas dibatalkan tercatat, uang masuk/keluar ditandai terhapus. */
export async function deleteEntry(kind: 'sale' | 'entry', id: string) {
  if (kind === 'sale') {
    unwrap(await supabase.rpc('cancel_paid_order', { p_order: id, p_reason: null }))
    return
  }
  const rows = unwrap(
    await supabase.from('cash_entries').update({ deleted_at: new Date().toISOString() }).eq('id', id).select('id'),
  ) as { id: string }[]
  if (rows.length === 0) throw new ShownError('Catatan tidak ditemukan atau sudah dihapus.')
}

/** Muat ulang semua daftar & ringkasan setelah menghapus. */
export function useRefreshMoney() {
  const qc = useQueryClient()
  return () =>
    Promise.all(
      ['income', 'expenses', 'expense', 'daily_income_expense'].map((k) => qc.invalidateQueries({ queryKey: [k] })),
    )
}
