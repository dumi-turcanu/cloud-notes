import { useEffect, useRef, type ReactNode } from 'react'

interface ModalProps {
  /** Accessible name for the dialog (e.g. "Create a note"). */
  label: string
  onClose: () => void
  children: ReactNode
}

/** Accessible modal (replaces inline forms). Render it only while open; it closes on Escape or backdrop click. */
export function Modal({ label, onClose, children }: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const firstField = panelRef.current?.querySelector<HTMLElement>('input, textarea')
    ;(firstField ?? panelRef.current)?.focus()
    return () => previous?.focus()
  }, [])

  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className="max-h-[calc(100vh-3rem)] w-full max-w-lg overflow-y-auto rounded-xl border border-gray-600 bg-gray-800 p-6 shadow-2xl focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  )
}