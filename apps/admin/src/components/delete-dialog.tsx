import { formatRupiah } from '@poskas/core'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'

import { LoadingButton } from '@/components/loading-button'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { deleteEntry, useRefreshMoney } from '@/lib/income'
import { useAction } from '@/lib/use-action'

/** Tombol tempat sampah + konfirmasi untuk menghapus satu pemasukan/pengeluaran. */
export function DeleteEntryButton({
  kind,
  id,
  name,
  amount,
  title,
  onDeleted,
}: {
  kind: 'sale' | 'entry'
  id: string
  name: string
  amount: number
  title: string
  onDeleted?: () => void
}) {
  const [open, setOpen] = useState(false)
  const refresh = useRefreshMoney()
  const del = useAction(
    async () => {
      await deleteEntry(kind, id)
      setOpen(false)
      onDeleted?.()
      await refresh()
    },
    { success: 'Berhasil dihapus.' },
  )

  return (
    // Klik di dialog (portal) tetap merambat ke baris tabel lewat pohon React; hentikan di sini.
    <span onClick={(e) => e.stopPropagation()}>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Hapus ${name}`}
        className="text-muted-foreground hover:text-destructive"
        onClick={(e) => {
          e.stopPropagation()
          setOpen(true)
        }}
      >
        <Trash2 />
      </Button>
      <Dialog open={open} onOpenChange={(o) => !del.pending && setOpen(o)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <p className="flex justify-between gap-4 rounded-md border px-3 py-2 text-sm">
            <span className="font-medium">{name}</span>
            <span className="tabular-nums">{formatRupiah(amount)}</span>
          </p>
          <DialogFooter>
            <Button variant="outline" disabled={del.pending} onClick={() => setOpen(false)}>
              Batal
            </Button>
            <LoadingButton variant="destructive" loading={del.pending} loadingText="Menghapus..." onClick={() => del.run()}>
              Hapus
            </LoadingButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </span>
  )
}
