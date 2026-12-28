import { useEffect, useRef, useSyncExternalStore } from 'react'

interface Message {
  text: string
  undo?: () => void
}

const none: Message = { text: '' }
let current = none
let timer = 0
const listeners = new Set<() => void>()
const set = (next: Message) => {
  current = next
  listeners.forEach((listener) => listener())
}

export const hideToast = () => set(none)

/** With `undo` the message stays longer, so there is time to tap it. */
export function toast(text: string, undo?: () => void) {
  clearTimeout(timer)
  set({ text, undo })
  timer = window.setTimeout(hideToast, undo ? 5000 : 2000)
}

export function Toast() {
  const ref = useRef<HTMLDivElement>(null)
  const message = useSyncExternalStore(
    (listener) => (listeners.add(listener), () => void listeners.delete(listener)),
    () => current,
  )
  // The browser's top layer: otherwise an open sheet covers the message.
  useEffect(() => {
    ref.current?.hidePopover?.()
    if (message.text) ref.current?.showPopover?.()
  }, [message])
  return (
    <div className="say" role="status" popover="manual" ref={ref}>
      {message.text && (
        <span>
          {message.text}
          {message.undo && (
            <button
              onClick={() => {
                message.undo!()
                hideToast()
              }}
            >
              Вернуть
            </button>
          )}
        </span>
      )}
    </div>
  )
}
