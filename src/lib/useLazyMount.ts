import { useEffect, useState } from 'react'

/**
 * For drawers and dialogs: keep them out of the DOM until first opened (so their
 * headings, images and text are not on every page as hidden content), then keep
 * them mounted so the close transition still plays.
 *
 * `shown` turns true one frame after mounting, so the open transition plays too.
 */
export function useLazyMount(open: boolean) {
  const [mounted, setMounted] = useState(open)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    if (open && !mounted) {
      setMounted(true)
      return
    }
    if (!open) {
      setShown(false)
      return
    }
    const frame = window.requestAnimationFrame(() => setShown(true))
    return () => window.cancelAnimationFrame(frame)
  }, [open, mounted])

  return { mounted, shown }
}
