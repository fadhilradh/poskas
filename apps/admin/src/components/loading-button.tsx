import type { ComponentProps, ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'

/** Button yang nonaktif + tampil spinner selama `loading`. Pasangkan dengan `useAction`. */
export function LoadingButton({
  loading,
  loadingText,
  disabled,
  children,
  ...props
}: ComponentProps<typeof Button> & { loading: boolean; loadingText?: ReactNode }) {
  return (
    <Button disabled={loading || disabled} aria-busy={loading || undefined} {...props}>
      {loading ? (
        <>
          <Spinner />
          {loadingText ?? children}
        </>
      ) : (
        children
      )}
    </Button>
  )
}
