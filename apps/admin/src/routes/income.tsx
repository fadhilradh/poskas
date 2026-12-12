import { formatRupiah } from '@poskas/core'
import { useState } from 'react'

import { AppShell } from '@/components/app-shell'
import { DeleteEntryButton } from '@/components/delete-dialog'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useIncome } from '@/lib/income'

const PAGE = 50
const when = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta',
})

export function IncomePage() {
  return <AppShell>{() => <IncomeList />}</AppShell>
}

function IncomeList() {
  const [limit, setLimit] = useState(PAGE)
  const { data, isLoading, isFetching, error } = useIncome(limit)
  const items = data?.items ?? []

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Pemasukan</h1>
      <Card className="py-0">
        {isLoading ? (
          <div className="h-48 animate-pulse rounded-xl bg-muted" />
        ) : error ? (
          <p className="p-4 text-sm text-destructive">Gagal memuat pemasukan: {error.message}</p>
        ) : items.length === 0 ? (
          <p className="p-6 text-center text-muted-foreground">Belum ada pemasukan.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Nama</TableHead>
                <TableHead>Bayar</TableHead>
                <TableHead>Dicatat oleh</TableHead>
                <TableHead>Waktu</TableHead>
                <TableHead className="text-right">Jumlah</TableHead>
                <TableHead className="w-12 pr-4" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((i) => (
                <TableRow key={`${i.kind}-${i.id}`}>
                  <TableCell className="pl-4 font-medium">{i.name}</TableCell>
                  <TableCell className="text-muted-foreground">{i.method ?? '-'}</TableCell>
                  <TableCell>{i.createdBy ?? '-'}</TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">{when.format(new Date(i.at))}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{formatRupiah(i.amount)}</TableCell>
                  <TableCell className="pr-4 text-right">
                    <DeleteEntryButton kind={i.kind} id={i.id} name={i.name} amount={i.amount} title="Hapus pemasukan?" />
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
