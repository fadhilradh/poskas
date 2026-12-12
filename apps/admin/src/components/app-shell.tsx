import { Link, Navigate } from '@tanstack/react-router'
import { LogOut } from 'lucide-react'
import type { ReactNode } from 'react'

import { LoadingButton } from '@/components/loading-button'
import { useOwner, type OwnerProfile } from '@/lib/auth'
import { supabase } from '@/lib/supabase'
import { unwrap, useAction } from '@/lib/use-action'

const NAV = [
  { to: '/', label: 'Ringkasan' },
  { to: '/pemasukan', label: 'Pemasukan' },
  { to: '/pengeluaran', label: 'Pengeluaran' },
  { to: '/pengguna', label: 'Pengguna' },
  { to: '/hp', label: 'HP kasir' },
] as const

/** Kerangka halaman dashboard: wajib login owner, header + navigasi. */
export function AppShell({ children }: { children: (owner: OwnerProfile) => ReactNode }) {
  const { data, isLoading, error } = useOwner()
  const logout = useAction(async () => unwrap(await supabase.auth.signOut()), { success: 'Berhasil keluar.' })

  if (isLoading) return <p className="p-6 text-muted-foreground">Memuat…</p>
  if (error) return <p className="p-6 text-destructive">Gagal memuat: {error.message}</p>
  if (!data?.owner) return <Navigate to="/masuk" />

  return (
    <div className="min-h-dvh bg-muted/40">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <p className="font-semibold">{data.owner.outlet_name}</p>
          <nav className="order-last -mx-1 flex w-full gap-1 overflow-x-auto [scrollbar-width:none] sm:order-none sm:mx-0 sm:w-auto">
            {NAV.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                className="shrink-0 rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                activeProps={{ className: 'bg-accent text-accent-foreground font-medium' }}
                activeOptions={{ exact: n.to === '/' }}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-sm text-muted-foreground sm:inline">{data.owner.name}</span>
            <LoadingButton variant="ghost" size="sm" loading={logout.pending} onClick={() => logout.run()}>
              <LogOut /> Keluar
            </LoadingButton>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl p-4 sm:p-6">{children(data.owner)}</main>
    </div>
  )
}
