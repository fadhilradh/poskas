import { Navigate } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'

import { useOwner } from '@/lib/auth'
import { supabase, supabaseConfigured } from '@/lib/supabase'

export function LoginPage() {
  const { data } = useOwner()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (data?.owner) return <Navigate to="/" />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) setError('Email atau kata sandi salah.')
  }

  const notOwner = data?.session && !data.owner

  return (
    <main className="min-h-dvh grid place-items-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-sm space-y-4">
        <div>
          <h1 className="text-xl font-semibold">Masuk dashboard</h1>
          <p className="text-sm text-gray-500">Khusus pemilik resto.</p>
        </div>
        {!supabaseConfigured && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            Supabase belum diatur. Isi <code>apps/admin/.env</code> dari <code>.env.example</code>.
          </p>
        )}
        {notOwner && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            Akun ini bukan akun pemilik.{' '}
            <button type="button" className="underline" onClick={() => supabase.auth.signOut()}>
              Keluar
            </button>
          </p>
        )}
        <label className="block space-y-1">
          <span className="text-sm font-medium">Email</span>
          <input
            type="email" required autoComplete="email" value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-green-600"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">Kata sandi</span>
          <input
            type="password" required autoComplete="current-password" value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-green-600"
          />
        </label>
        {error && <p className="text-sm text-red-700">{error}</p>}
        <button
          disabled={busy || !supabaseConfigured}
          className="w-full rounded-lg bg-green-600 py-2.5 font-medium text-white disabled:opacity-50"
        >
          {busy ? 'Masuk…' : 'Masuk'}
        </button>
      </form>
    </main>
  )
}
