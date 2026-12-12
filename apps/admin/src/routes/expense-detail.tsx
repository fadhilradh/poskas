import { formatRupiah } from '@poskas/core'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { ArrowLeft, Maximize2 } from 'lucide-react'
import { useState } from 'react'

import { AppShell } from '@/components/app-shell'
import { DeleteEntryButton } from '@/components/delete-dialog'
import { NotaDialog, NotaImage } from '@/components/nota-preview'
import { Card, CardContent } from '@/components/ui/card'
import { fmtLong } from '@/lib/dates'
import { useExpense, useNotaUrls } from '@/lib/expenses'

const time = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta',
})

export function ExpenseDetailPage() {
  return <AppShell>{() => <Detail />}</AppShell>
}

function Detail() {
  const { id } = useParams({ from: '/pengeluaran/$id' })
  const { data: e, isLoading, error } = useExpense(id)
  const urls = useNotaUrls(e?.photoPath ? [e.photoPath] : [])
  const url = e?.photoPath ? urls.data?.[e.photoPath] : undefined
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link to="/pengeluaran" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Pengeluaran
        </Link>
        {e && (
          <DeleteEntryButton
            kind="entry" id={e.id} name={e.name} amount={e.amount} title="Hapus pengeluaran?"
            onDeleted={() => navigate({ to: '/pengeluaran' })}
          />
        )}
      </div>

      {isLoading ? (
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
      ) : error ? (
        <p className="text-sm text-destructive">Gagal memuat pengeluaran.</p>
      ) : !e ? (
        <p className="text-muted-foreground">Pengeluaran tidak ditemukan.</p>
      ) : (
        <div className="grid gap-6 md:grid-cols-[1fr_1.2fr]">
          <Card>
            <CardContent className="space-y-5">
              <div>
                <h1 className="text-xl font-semibold">{e.name}</h1>
                <p className="mt-2 text-3xl font-semibold tabular-nums">{formatRupiah(e.amount)}</p>
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
                <dt className="text-muted-foreground">Kategori</dt>
                <dd>{e.category ?? '-'}</dd>
                <dt className="text-muted-foreground">Dicatat oleh</dt>
                <dd>{e.createdBy ?? '-'}</dd>
                <dt className="text-muted-foreground">Waktu</dt>
                <dd>{time.format(new Date(e.occurredAt))}</dd>
                <dt className="text-muted-foreground">Hari kasir</dt>
                <dd>{fmtLong(e.businessDate)}</dd>
                {e.note && e.note.trim() !== e.name && (
                  <>
                    <dt className="text-muted-foreground">Catatan</dt>
                    <dd className="whitespace-pre-wrap">{e.note}</dd>
                  </>
                )}
              </dl>
            </CardContent>
          </Card>

          <Card className="overflow-hidden py-0">
            {!e.photoPath ? (
              <div className="grid h-64 place-items-center text-muted-foreground">Tanpa bukti</div>
            ) : !url ? (
              <div className="h-96 animate-pulse bg-muted" />
            ) : (
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="group relative block w-full bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                aria-label="Perbesar bukti"
              >
                <NotaImage url={url} alt={`Bukti ${e.name}`} className="mx-auto max-h-[70dvh] w-auto object-contain" />
                <span className="absolute top-3 right-3 rounded-md bg-background/90 p-1.5 opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
                  <Maximize2 className="size-4" />
                </span>
              </button>
            )}
          </Card>
          {url && <NotaDialog url={url} title={e.name} open={open} onOpenChange={setOpen} />}
        </div>
      )}
    </div>
  )
}
