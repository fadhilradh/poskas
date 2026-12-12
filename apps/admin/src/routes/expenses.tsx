import { formatRupiah } from '@poskas/core'
import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import { AppShell } from '@/components/app-shell'
import { DeleteEntryButton } from '@/components/delete-dialog'
import { NotaThumb } from '@/components/nota-preview'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useExpenses, useNotaUrls } from '@/lib/expenses'

const PAGE = 50
const when = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta',
})

export function ExpensesPage() {
  return <AppShell>{() => <Expenses />}</AppShell>
}

function Expenses() {
  const [limit, setLimit] = useState(PAGE)
  const navigate = useNavigate()
  const { data, isLoading, isFetching, error } = useExpenses(limit)
  const items = data?.items ?? []
  const urls = useNotaUrls(items.flatMap((e) => (e.photoPath ? [e.photoPath] : [])))

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Pengeluaran</h1>
      <Card className="py-0">
        {isLoading ? (
          <div className="h-48 animate-pulse rounded-xl bg-muted" />
        ) : error ? (
          <p className="p-4 text-sm text-destructive">Gagal memuat pengeluaran.</p>
        ) : items.length === 0 ? (
          <p className="p-6 text-center text-muted-foreground">Belum ada pengeluaran.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16 pl-4">Bukti</TableHead>
                <TableHead>Nama</TableHead>
                <TableHead>Kategori</TableHead>
                <TableHead>Dicatat oleh</TableHead>
                <TableHead>Waktu</TableHead>
                <TableHead className="text-right">Harga</TableHead>
                <TableHead className="w-12 pr-4" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((e) => (
                <TableRow
                  key={e.id}
                  className="cursor-pointer"
                  onClick={() => navigate({ to: '/pengeluaran/$id', params: { id: e.id } })}
                >
                  <TableCell className="pl-4">
                    <NotaThumb
                      title={e.name}
                      loading={!!e.photoPath && urls.isLoading}
                      url={e.photoPath ? urls.data?.[e.photoPath] : null}
                    />
                  </TableCell>
                  <TableCell className="font-medium">
                    <Link
                      to="/pengeluaran/$id" params={{ id: e.id }} className="hover:underline"
                      onClick={(ev) => ev.stopPropagation()}
                    >
                      {e.name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{e.category ?? '-'}</TableCell>
                  <TableCell>{e.createdBy ?? '-'}</TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">{when.format(new Date(e.occurredAt))}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{formatRupiah(e.amount)}</TableCell>
                  <TableCell className="pr-4 text-right">
                    <DeleteEntryButton kind="entry" id={e.id} name={e.name} amount={e.amount} title="Hapus pengeluaran?" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
      {data?.hasMore && (
        <div className="flex justify-center">
          <Button variant="outline" disabled={isFetching} onClick={() => setLimit((l) => l + PAGE)}>
            Muat lagi
          </Button>
        </div>
      )}
    </div>
  )
}
