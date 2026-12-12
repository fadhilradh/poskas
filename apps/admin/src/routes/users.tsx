import { hashPin, isValidPin, isValidUsername, normalizeUsername } from '@poskas/core'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'

import { AppShell } from '@/components/app-shell'
import { LoadingButton } from '@/components/loading-button'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { OwnerProfile } from '@/lib/auth'
import { invokeFunction } from '@/lib/functions'
import { supabase } from '@/lib/supabase'
import { unwrap, useAction } from '@/lib/use-action'

type Role = 'owner' | 'cashier' | 'member'
type Person = { id: string; name: string; role: Role; username: string | null; active: boolean; hasPin: boolean }
const MIN_PASSWORD = 8
const ROLE_LABEL: Record<Role, string> = { owner: 'Admin', cashier: 'Kasir', member: 'Anggota' }
const ROLE_ORDER: Record<Role, number> = { owner: 0, cashier: 1, member: 2 }
type Editing = { mode: 'add' } | { mode: 'edit'; person: Person } | null

export function UsersPage() {
  return <AppShell>{(owner) => <Users owner={owner} />}</AppShell>
}

function Users({ owner }: { owner: OwnerProfile }) {
  const [editing, setEditing] = useState<Editing>(null)
  const { data, isLoading, error } = useQuery({
    queryKey: ['profiles'],
    queryFn: async (): Promise<Person[]> => {
      const rows = unwrap(
        await supabase
          .from('profiles')
          .select('id, name, role, username, active, pin_hash')
          .is('deleted_at', null)
          .order('name'),
      )
      return (rows ?? [])
        .map((r) => ({ id: r.id, name: r.name, role: r.role as Role, username: r.username, active: r.active, hasPin: !!r.pin_hash }))
        .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role])
    },
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Pengguna</h1>
        <Button onClick={() => setEditing({ mode: 'add' })}>
          <Plus /> Tambah pengguna
        </Button>
      </div>

      <Card className="py-0">
        {isLoading ? (
          <div className="h-40 animate-pulse rounded-xl bg-muted" />
        ) : error ? (
          <p className="p-4 text-sm text-destructive">Gagal memuat pengguna.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Nama</TableHead>
                <TableHead>Peran</TableHead>
                <TableHead>Login</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="pr-4 text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.map((p) => (
                <PersonRow key={p.id} person={p} isSelf={p.id === owner.id} onEdit={() => setEditing({ mode: 'edit', person: p })} />
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <PersonDialog editing={editing} outletId={owner.outlet_id} onClose={() => setEditing(null)} />
    </div>
  )
}

function PersonRow({ person, isSelf, onEdit }: { person: Person; isSelf: boolean; onEdit: () => void }) {
  const qc = useQueryClient()
  const toggle = useAction(
    async () => {
      unwrap(await supabase.from('profiles').update({ active: !person.active }).eq('id', person.id))
      await qc.invalidateQueries({ queryKey: ['profiles'] })
    },
    { success: person.active ? `${person.name} dinonaktifkan.` : `${person.name} diaktifkan.` },
  )

  return (
    <TableRow className={person.active ? undefined : 'text-muted-foreground'}>
      <TableCell className="pl-4 font-medium">{person.name}</TableCell>
      <TableCell>
        <Badge variant={person.role === 'owner' ? 'default' : 'secondary'}>
          {ROLE_LABEL[person.role]}
        </Badge>
      </TableCell>
      <TableCell>
        {person.role === 'member'
          ? person.username ?? <span className="text-muted-foreground">Belum</span>
          : person.hasPin ? 'PIN sudah diatur' : <span className="text-muted-foreground">PIN belum</span>}
      </TableCell>
      <TableCell>{person.active ? 'Aktif' : 'Nonaktif'}</TableCell>
      <TableCell className="space-x-2 pr-4 text-right">
        <Button variant="outline" size="sm" onClick={onEdit}>Ubah</Button>
        {!isSelf && (
          <LoadingButton variant="ghost" size="sm" loading={toggle.pending} onClick={() => toggle.run()}>
            {person.active ? 'Nonaktifkan' : 'Aktifkan'}
          </LoadingButton>
        )}
      </TableCell>
    </TableRow>
  )
}

function PersonDialog({ editing, outletId, onClose }: { editing: Editing; outletId: string; onClose: () => void }) {
  return (
    <Dialog open={editing !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        {editing && (
          <PersonForm
            key={editing.mode === 'edit' ? editing.person.id : 'add'}
            editing={editing}
            outletId={outletId}
            onDone={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function PersonForm({ editing, outletId, onDone }: { editing: NonNullable<Editing>; outletId: string; onDone: () => void }) {
  const qc = useQueryClient()
  const person = editing.mode === 'edit' ? editing.person : null
  const [name, setName] = useState(person?.name ?? '')
  const [pin, setPin] = useState('')
  const [role, setRole] = useState<Role>(person?.role ?? 'cashier')
  const [username, setUsername] = useState(person?.username ?? '')
  const [password, setPassword] = useState('')
  // Profil yang sudah dibuat tapi loginnya gagal: simpan ulang = ubah, bukan tambah lagi.
  const createdId = useRef<string | null>(null)
  const hasLogin = !!person?.username
  const canChooseRole = person?.role !== 'owner' && !hasLogin
  const isMember = role === 'member'
  const pinRequired = !isMember && !person?.hasPin
  const pinInvalid = !isMember && pin !== '' && !isValidPin(pin)
  const normalized = normalizeUsername(username)
  const usernameInvalid = isMember && username !== '' && !isValidUsername(normalized)
  const passwordRequired = isMember && !hasLogin
  const passwordInvalid = isMember && password !== '' && password.length < MIN_PASSWORD

  const save = useAction(
    async () => {
      const changes: { name: string; pin_hash?: string; role?: Role } = { name: name.trim() }
      if (!isMember && pin) changes.pin_hash = await hashPin(pin)
      if (canChooseRole) changes.role = role
      let id = person?.id ?? createdId.current
      if (id) {
        unwrap(await supabase.from('profiles').update(changes).eq('id', id))
      } else {
        const row = unwrap(await supabase.from('profiles').insert({ ...changes, outlet_id: outletId }).select('id').single())
        if (!row) throw new Error('Profil tidak terbuat')
        id = row.id
        createdId.current = id
      }
      try {
        if (isMember && (normalized !== (person?.username ?? '') || password)) {
          await invokeFunction('member_login', { profile_id: id, username: normalized, password })
        }
      } finally {
        await Promise.all([
          qc.invalidateQueries({ queryKey: ['profiles'] }),
          qc.invalidateQueries({ queryKey: ['owner'] }),
        ])
      }
    },
    { success: person ? 'Perubahan disimpan.' : 'Pengguna ditambahkan.' },
  )

  const invalid =
    !name.trim() || pinInvalid || (pinRequired && !pin) ||
    (isMember && (!normalized || usernameInvalid || passwordInvalid || (passwordRequired && !password)))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (invalid) return
    if ((await save.run()).ok) onDone()
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{person ? `Ubah ${person.name}` : 'Tambah pengguna'}</DialogTitle>
      </DialogHeader>
      <div className="grid gap-2">
        <Label htmlFor="person-name">Nama</Label>
        <Input
          id="person-name" required maxLength={40} autoComplete="off" value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      {canChooseRole && (
        <div className="grid gap-2">
          <Label id="person-role">Tipe</Label>
          <ToggleGroup
            type="single" variant="outline" value={role} aria-labelledby="person-role" className="w-full"
            onValueChange={(v) => v && setRole(v as Role)}
          >
            <ToggleGroupItem value="cashier" className="flex-1">Kasir</ToggleGroupItem>
            <ToggleGroupItem value="member" className="flex-1">Anggota</ToggleGroupItem>
          </ToggleGroup>
        </div>
      )}
      {isMember ? (
        <>
          <div className="grid gap-2">
            <Label htmlFor="person-username">Username</Label>
            <Input
              id="person-username" required maxLength={32} autoComplete="off" autoCapitalize="none" spellCheck={false}
              value={username} onChange={(e) => setUsername(e.target.value)}
              aria-invalid={usernameInvalid || undefined}
            />
            {usernameInvalid && (
              <p className="text-sm text-destructive">3-32 huruf kecil/angka; boleh titik, minus, garis bawah.</p>
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="person-password">{hasLogin ? 'Password baru' : 'Password'}</Label>
            <Input
              id="person-password" type="password" autoComplete="new-password" required={passwordRequired}
              placeholder={hasLogin ? 'Kosongkan bila tidak diganti' : `Minimal ${MIN_PASSWORD} karakter`}
              value={password} onChange={(e) => setPassword(e.target.value)}
              aria-invalid={passwordInvalid || undefined}
            />
            {passwordInvalid && <p className="text-sm text-destructive">Password minimal {MIN_PASSWORD} karakter.</p>}
          </div>
        </>
      ) : (
        <div className="grid gap-2">
          <Label htmlFor="person-pin">{person?.hasPin ? 'PIN baru' : 'PIN'}</Label>
          <Input
            id="person-pin" type="password" inputMode="numeric" autoComplete="new-password"
            required={pinRequired} maxLength={6} placeholder={person?.hasPin ? 'Kosongkan bila tidak diganti' : '4-6 angka'}
            value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            aria-invalid={pinInvalid || undefined}
          />
          {pinInvalid && <p className="text-sm text-destructive">PIN harus 4-6 angka.</p>}
        </div>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.pending}>Batal</Button>
        <LoadingButton type="submit" loading={save.pending} disabled={invalid}>
          Simpan
        </LoadingButton>
      </DialogFooter>
    </form>
  )
}
