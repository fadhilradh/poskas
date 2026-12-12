import { useQuery } from '@tanstack/react-query'

import { supabase } from '@/lib/supabase'
import { unwrap } from '@/lib/use-action'

export type Expense = {
  id: string
  amount: number
  name: string
  category: string | null
  note: string | null
  createdBy: string | null
  occurredAt: string
  businessDate: string
  photoPath: string | null
}

const SELECT = 'id, amount, purpose, note, occurred_at, business_date, photo_path, cash_categories(name), profiles(name)'

type Raw = {
  id: string
  amount: number | string
  purpose: string | null
  note: string | null
  occurred_at: string
  business_date: string
  photo_path: string | null
  cash_categories: { name: string } | null
  profiles: { name: string } | null
}

function toExpense(r: Raw): Expense {
  const category = r.cash_categories?.name ?? null
  return {
    id: r.id,
    amount: Number(r.amount),
    name: r.purpose?.trim() || r.note?.trim() || category || 'Pengeluaran',
    category,
    note: r.note,
    createdBy: r.profiles?.name ?? null,
    occurredAt: r.occurred_at,
    businessDate: r.business_date,
    photoPath: r.photo_path,
  }
}

/** Semua uang keluar (dari semua pengguna), terbaru dulu. */
export function useExpenses(limit: number) {
  return useQuery({
    queryKey: ['expenses', limit],
    queryFn: async () => {
      const rows = unwrap(
        await supabase
          .from('cash_entries')
          .select(SELECT)
          .eq('type', 'out')
          .is('deleted_at', null)
          .order('occurred_at', { ascending: false })
          .limit(limit + 1),
      ) as unknown as Raw[]
      return { items: rows.slice(0, limit).map(toExpense), hasMore: rows.length > limit }
    },
  })
}

export function useExpense(id: string) {
  return useQuery({
    queryKey: ['expense', id],
    queryFn: async () => {
      const row = unwrap(
        await supabase.from('cash_entries').select(SELECT).eq('id', id).eq('type', 'out').maybeSingle(),
      ) as unknown as Raw | null
      return row ? toExpense(row) : null
    },
  })
}

/** Signed URL nota (bucket privat), satu permintaan untuk banyak foto. Berlaku 1 jam. */
export function useNotaUrls(paths: string[]) {
  const key = [...new Set(paths)].sort()
  return useQuery({
    queryKey: ['nota-urls', key],
    enabled: key.length > 0,
    staleTime: 50 * 60_000,
    queryFn: async () => {
      const rows = unwrap(await supabase.storage.from('nota').createSignedUrls(key, 3600))
      const map: Record<string, string> = {}
      for (const r of rows ?? []) if (r.path && r.signedUrl) map[r.path] = r.signedUrl
      return map
    },
  })
}
