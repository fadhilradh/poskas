import { formatRupiah } from '@poskas/core'
import { Navigate } from '@tanstack/react-router'

import { useOwner } from '@/lib/auth'
import { supabase } from '@/lib/supabase'

/** Kerangka M0. Ringkasan, analytics, dan pengaturan dibangun di M4. */
export function HomePage() {
  const { data, isLoading, error } = useOwner()

  if (isLoading) return <p className="p-6 text-gray-500">Memuat…</p>
  if (error) return <p className="p-6 text-red-700">Gagal memuat: {error.message}</p>
  if (!data?.owner) return <Navigate to="/masuk" />

  return (
    <div className="min-h-dvh">
      <header className="flex items-center justify-between border-b bg-white px-6 py-3">
        <div>
          <p className="font-semibold">{data.owner.outlet_name}</p>
          <p className="text-sm text-gray-500">Halo, {data.owner.name}</p>
        </div>
        <button onClick={() => supabase.auth.signOut()} className="text-sm text-gray-600 hover:underline">
          Keluar
        </button>
      </header>
      <main className="mx-auto max-w-5xl p-6">
        <h1 className="text-2xl font-semibold">Ringkasan</h1>
        <p className="mt-1 text-gray-500">Laporan muncul di sini setelah app kasir mulai mencatat.</p>
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          {['Omzet bersih', 'Laba bersih', 'Jumlah transaksi', 'Rata-rata per transaksi'].map((label) => (
            <div key={label} className="rounded-2xl bg-white p-4 shadow-sm">
              <p className="text-sm text-gray-500">{label}</p>
              <p className="mt-1 text-2xl font-semibold">{label === 'Jumlah transaksi' ? '0' : formatRupiah(0)}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}
