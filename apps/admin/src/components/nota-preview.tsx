import { ImageOff, ReceiptText } from 'lucide-react'
import { useState } from 'react'

import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

/** Thumbnail nota; klik membuka preview besar di tempat (tanpa pindah halaman). */
export function NotaThumb({
  url,
  title,
  className,
  loading,
}: {
  url: string | null | undefined
  title: string
  className?: string
  loading?: boolean
}) {
  const [open, setOpen] = useState(false)

  if (loading) return <div className={cn('size-12 animate-pulse rounded-md bg-muted', className)} />
  if (!url) {
    return (
      <div
        className={cn('grid size-12 place-items-center rounded-md border border-dashed text-muted-foreground', className)}
        title="Tanpa bukti"
      >
        <ReceiptText className="size-4" />
      </div>
    )
  }

  return (
    <>
      <button
        type="button"
        aria-label={`Lihat bukti ${title}`}
        onClick={(e) => {
          e.stopPropagation()
          setOpen(true)
        }}
        className={cn(
          'size-12 overflow-hidden rounded-md border bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
          className,
        )}
      >
        <NotaImage url={url} alt={`Bukti ${title}`} className="size-full object-cover" />
      </button>
      <NotaDialog url={url} title={title} open={open} onOpenChange={setOpen} />
    </>
  )
}

export function NotaDialog({
  url,
  title,
  open,
  onOpenChange,
}: {
  url: string
  title: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] sm:max-w-2xl" onClick={(e) => e.stopPropagation()}>
        <DialogTitle>{title}</DialogTitle>
        <div className="grid max-h-[78dvh] place-items-center overflow-auto rounded-lg bg-muted">
          <NotaImage url={url} alt={`Bukti ${title}`} className="max-h-[78dvh] w-auto object-contain" />
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function NotaImage({ url, alt, className }: { url: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) {
    return (
      <div className="grid size-full place-items-center p-2 text-muted-foreground" title="Bukti tidak bisa dimuat">
        <ImageOff className="size-4" />
      </div>
    )
  }
  return <img src={url} alt={alt} loading="lazy" className={className} onError={() => setFailed(true)} />
}
