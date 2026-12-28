import { useSyncExternalStore } from 'react'

/** Addresses after the hash work on any hosting and with the back button. */
export const path = () => (location.hash.startsWith('#/') ? location.hash.slice(1) : '/')
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((listener) => listener())
addEventListener('popstate', tell)
addEventListener('hashchange', tell)

export function go(to: string, { replace = false } = {}) {
  if (to === path()) return
  if (replace) history.replaceState(history.state, '', `#${to}`)
  else history.pushState({ inside: true }, '', `#${to}`)
  tell()
}

/** Goes back to where the user came from, or to `parent` if the page was opened by a link. */
export function back(parent: string) {
  if (history.state?.inside) history.back()
  else go(parent, { replace: true })
}

export const onPath = (listener: () => void) => (listeners.add(listener), () => void listeners.delete(listener))
export const usePath = () => useSyncExternalStore(onPath, path)
