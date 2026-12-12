import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import QRCode from 'react-qr-code'

import { AppShell } from '@/components/app-shell'
import { LoadingButton } from '@/components/loading-button'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { invokeFunction } from '@/lib/functions'
import { supabase } from '@/lib/supabase'
import { unwrap, useAction } from '@/lib/use-action'

type Device = { id: string; name: string; letter: string; paired: boolean; revoked: boolean }
type Pairing = { name: string; code: string; expiresAt: string }
type CreateResult = { device_id: string; code: string; expires_at: string }

export function DevicesPage() {
  return <AppShell>{() => <Devices />}</AppShell>
}

function Devices() {
  const queryClient = useQueryClient()
  const [adding, setAdding] = useState(false)
  const [pairing, setPairing] = useState<Pairing | null>(null)
  const { data, isLoading, error } = useQuery({
    queryKey: ['devices'],
    queryFn: async (): Promise<Device[]> => {
      const rows = unwrap(
        await supabase.from('devices').select('id, name, letter, user_id, revoked_at').is('deleted_at', null).order('letter'),
      )
      return (rows ?? []).map((r) => ({ id: r.id, name: r.name, letter: r.letter, paired: !!r.user_id, revoked: !!r.revoked_at }))
    },
  })

  const reconnect = useAction(
    async (d: Device) => {
      const r = await invokeFunction<CreateResult>('device_pair', { action: 'create', device_id: d.id })
      setPairing({ name: d.name, code: r.code, expiresAt: r.expires_at })
    },
    { success: 'Kode dibuat.' },
  )

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">HP kasir</h1>
        <Button onClick={() => setAdding(true)}>
          <Plus /> Tambah HP
        </Button>
      </div>

      <Card className="py-0">
        {isLoading ? (
          <div className="h-40 animate-pulse rounded-xl bg-muted" />
        ) : error ? (
          <p className="p-4 text-sm text-destructive">Gagal memuat HP.</p>
        ) : !data?.length ? (
          <p className="p-4 text-sm text-muted-foreground">Belum ada HP kasir.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Nama</TableHead>
                <TableHead>Awalan bon</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="pr-4 text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="pl-4 font-medium">{d.name}</TableCell>
                  <TableCell className="tabular-nums">{d.letter}-001</TableCell>
                  <TableCell>
                    {d.revoked ? (
                      <Badge variant="destructive">Dicabut</Badge>
                    ) : d.paired ? (
                      <Badge variant="secondary">Tersambung</Badge>
                    ) : (
                      <Badge variant="outline">Belum tersambung</Badge>
                    )}
                  </TableCell>
                  <TableCell className="pr-4 text-right">
                    {!d.revoked && (
                      <LoadingButton variant="outline" size="sm" loading={reconnect.pending} onClick={() => reconnect.run(d)}>
                        {d.paired ? 'Sambungkan ulang' : 'Sambungkan'}
                      </LoadingButton>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <AddDeviceDialog
        open={adding}
        onOpenChange={setAdding}
        onCreated={(p) => {
          setAdding(false)
          setPairing(p)
          void queryClient.invalidateQueries({ queryKey: ['devices'] })
        }}
      />
      <PairingDialog
        pairing={pairing}
        onClose={() => {
          setPairing(null)
          void queryClient.invalidateQueries({ queryKey: ['devices'] })
        }}
      />
    </div>
  )
}

function AddDeviceDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (p: Pairing) => void
}) {
  const [name, setName] = useState('')
  const create = useAction(
    async () => {
      const r = await invokeFunction<CreateResult>('device_pair', { action: 'create', name: name.trim() })
      onCreated({ name: name.trim(), code: r.code, expiresAt: r.expires_at })
      setName('')
    },
    { success: 'HP ditambahkan.' },
  )
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (name.trim()) void create.run()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Tambah HP kasir</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="device-name">Nama HP</Label>
            <Input
              id="device-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Tablet kasir"
              maxLength={40}
              autoFocus
            />
          </div>
          <DialogFooter>
            <LoadingButton type="submit" loading={create.pending} disabled={!name.trim()}>
              Buat kode
            </LoadingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function PairingDialog({ pairing, onClose }: { pairing: Pairing | null; onClose: () => void }) {
  const until = pairing
    ? new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).format(
        new Date(pairing.expiresAt),
      )
    : ''
  return (
    <Dialog open={!!pairing} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Sambungkan {pairing?.name}</DialogTitle>
        </DialogHeader>
        {pairing && (
          <div className="flex flex-col items-center gap-4">
            <div className="rounded-lg bg-white p-3">
              <QRCode value={pairing.code} size={200} />
            </div>
            <p className="font-mono text-3xl font-semibold tracking-widest">
              {pairing.code.slice(0, 4)}-{pairing.code.slice(4)}
            </p>
            <p className="text-center text-sm text-muted-foreground">
              Di HP kasir: buka Poskas → Daftarkan HP kasir → pindai QR atau ketik kode. Berlaku sampai {until}.
            </p>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Selesai
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
