import { useLayoutEffect, useRef, type ReactNode } from 'react'

/** A bottom sheet. The browser keeps the focus inside and closes it on Esc. */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  // Runs before the effects of the content: they need the size of an open sheet.
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    // Otherwise the cursor lands in the search field and opens the keyboard.
    dialog.focus()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => event.target === ref.current && event.clientY < ref.current.getBoundingClientRect().top && onClose()}
    >
      {children}
    </dialog>
  )
}

interface ConfirmProps {
  title: string
  text: string
  yes: string
  no: string
  /** The action deletes data. */
  danger?: boolean
  onYes: () => void
  onClose: () => void
}

export const Confirm = ({ title, text, yes, no, danger, onYes, onClose }: ConfirmProps) => (
  <Sheet label={title} onClose={onClose}>
    <h2>{title}</h2>
    <p>{text}</p>
    <button className={`btn ${danger ? 'del' : ''}`} onClick={onYes}>
      {yes}
    </button>
    <button className="btn gr" onClick={onClose}>
      {no}
    </button>
  </Sheet>
)
