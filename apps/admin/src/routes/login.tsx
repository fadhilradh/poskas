import { errorDetail, isNetworkError } from '@poskas/core'
import { isValidUsername, normalizeUsername, usernameToEmail } from '@poskas/core'
import { Navigate } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'

import { LoadingButton } from '@/components/loading-button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useOwner } from '@/lib/auth'
import { unwrap, useAction } from '@/lib/use-action'
import { supabase, supabaseConfigured } from '@/lib/supabase'

export function LoginPage() {
  const { data } = useOwner()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [failed, setFailed] = useState(false)
  const login = useAction(
    async () => {
      if (!isValidUsername(normalizeUsername(username))) throw new Error('username')
      unwrap(await supabase.auth.signInWithPassword({ email: usernameToEmail(username), password }))
      void rememberPassword(normalizeUsername(username), password)
    },
    {
      success: 'Berhasil masuk.',
      error: (e) =>
        isNetworkError(e)
          ? `Tidak ada koneksi internet. Coba lagi. (${errorDetail(e)})`
          : /invalid login/i.test(errorDetail(e))
            ? 'Username atau kata sandi salah.'
            : `Gagal masuk: ${errorDetail(e)}`,
    },
  )

  if (data?.owner) return <Navigate to="/" />

  async function submit(e: FormEvent) {
    e.preventDefault()
    const res = await login.run()
    setFailed(!res.ok)
  }

  const notOwner = data?.session && !data.owner

  return (
    <main className="grid min-h-dvh place-items-center bg-muted/40 p-4">
      <Card className="w-full max-w-sm">
        <form method="post" onSubmit={submit} className="contents">
          <CardHeader>
            <CardTitle className="text-xl">Masuk dashboard</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {!supabaseConfigured && (
              <Alert>
                <AlertDescription>
                  Supabase belum diatur. Isi <code>apps/admin/.env</code> dari <code>.env.example</code>.
                </AlertDescription>
              </Alert>
            )}
            {notOwner && (
              <Alert>
                <AlertDescription>
                  <span>
                    Akun ini bukan akun pemilik.{' '}
                    <button type="button" className="underline" onClick={() => supabase.auth.signOut()}>
                      Keluar
                    </button>
                  </span>
                </AlertDescription>
              </Alert>
            )}
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username" name="username" required autoComplete="username" autoCapitalize="none" spellCheck={false}
                value={username} onChange={(e) => setUsername(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Kata sandi</Label>
              <Input
                id="password" name="password" type="password" required autoComplete="current-password" value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={failed || undefined}
              />
            </div>
          </CardContent>
          <CardFooter>
            <LoadingButton
              type="submit" size="lg" className="w-full"
              loading={login.pending} loadingText="Masuk…" disabled={!supabaseConfigured}
            >
              Masuk
            </LoadingButton>
          </CardFooter>
        </form>
      </Card>
    </main>
  )
}

/**
 * Minta browser menyimpan password. Login SPA (tanpa pindah halaman) sering tidak
 * dikenali sebagai login berhasil, jadi simpan eksplisit lewat Credential Management API
 * (Chrome/Edge). Browser lain tetap memakai deteksi form biasa (name + autocomplete).
 */
async function rememberPassword(id: string, password: string) {
  const PC = (window as unknown as { PasswordCredential?: new (d: { id: string; password: string }) => Credential })
    .PasswordCredential
  if (!PC || !navigator.credentials?.store) return
  try {
    await navigator.credentials.store(new PC({ id, password }))
  } catch {
    // Pengguna menolak atau browser tidak mendukung: abaikan.
  }
}
