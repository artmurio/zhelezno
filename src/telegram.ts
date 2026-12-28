import type { Cloud, Items } from './core/cloud'
import { telegramUser } from './core/launch'
import { back, onPath, path } from './router'

type Reply<T> = (error: unknown, result?: T) => void

/** The part of Telegram.WebApp used here. https://core.telegram.org/bots/webapps */
interface WebApp {
  isVersionAtLeast: (version: string) => boolean
  ready: () => void
  expand: () => void
  setHeaderColor: (color: string) => void
  setBackgroundColor: (color: string) => void
  setBottomBarColor: (color: string) => void
  disableVerticalSwipes: () => void
  BackButton: { show: () => void; hide: () => void; onClick: (handler: () => void) => void }
  HapticFeedback: { impactOccurred: (style: string) => void; notificationOccurred: (type: string) => void }
  CloudStorage: {
    getKeys: (reply: Reply<string[]>) => void
    getItems: (keys: string[], reply: Reply<Items>) => void
    setItem: (key: string, value: string, reply: Reply<boolean>) => void
    removeItems: (keys: string[], reply: Reply<boolean>) => void
  }
}

let app: WebApp | undefined

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const loadScript = () =>
  new Promise<void>((resolve) => {
    const script = document.createElement('script')
    script.src = 'https://telegram.org/js/telegram-web-app.js'
    script.onload = script.onerror = () => resolve()
    document.head.append(script)
  })

/** Outside Telegram does nothing. If Telegram's script does not load in time, the app opens without it. */
export async function connect() {
  if (telegramUser === null) return
  await Promise.race([loadScript(), wait(4000)])
  // The script has read the launch data, from here on the hash belongs to the router.
  if (location.hash.includes('tgWebApp')) history.replaceState(null, '', '#/')
  app = (window as { Telegram?: { WebApp?: WebApp } }).Telegram?.WebApp
  if (!app) return
  app.expand()
  const color = '#f8f8f9'
  if (app.isVersionAtLeast('6.9')) app.setHeaderColor(color)
  if (app.isVersionAtLeast('6.1')) app.setBackgroundColor(color)
  if (app.isVersionAtLeast('7.10')) app.setBottomBarColor(color)
  // Otherwise a downward swipe on the weight wheel closes the app.
  if (app.isVersionAtLeast('7.7')) app.disableVerticalSwipes()
  if (app.isVersionAtLeast('6.1')) backButton(app)
}

/** Removes Telegram's loading screen. */
export const shown = () => app?.ready()

const parents: Record<string, string> = { exercise: '/exercises', program: '/program', progress: '/progress', start: '/program', record: '/', train: '/' }

function backButton({ BackButton }: WebApp) {
  document.documentElement.classList.add('tg')
  const parent = () => {
    const [, page, id] = path().split('/')
    return id || page === 'start' || page === 'train' ? parents[page] : undefined
  }
  const update = () => (parent() ? BackButton.show() : BackButton.hide())
  BackButton.onClick(() => {
    // An open sheet closes first, as with the Escape key.
    const sheet = [...document.querySelectorAll('dialog[open]')].at(-1)
    if (sheet) sheet.dispatchEvent(new Event('cancel', { cancelable: true }))
    else back(parent() ?? '/')
  })
  onPath(update)
  update()
}

const signals = {
  set: { pattern: [30], tell: (it: WebApp['HapticFeedback']) => it.impactOccurred('medium') },
  record: { pattern: [40, 60, 40, 60, 120], tell: (it: WebApp['HapticFeedback']) => it.notificationOccurred('success') },
  time: { pattern: [120, 80, 120], tell: (it: WebApp['HapticFeedback']) => it.notificationOccurred('warning') },
  done: { pattern: [60, 60, 140], tell: (it: WebApp['HapticFeedback']) => it.notificationOccurred('success') },
}

export function buzz(signal: keyof typeof signals) {
  const { pattern, tell } = signals[signal]
  if (app?.isVersionAtLeast('6.1')) tell(app.HapticFeedback)
  else if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(pattern)
}

export function cloud(): Cloud | undefined {
  if (!telegramUser || !app?.isVersionAtLeast('6.9')) return
  const storage = app.CloudStorage
  const ask = <T>(call: (reply: Reply<T>) => void) =>
    new Promise<T>((resolve, reject) => {
      setTimeout(() => reject(new Error('Telegram did not answer')), 15_000)
      call((error, result) => (error ? reject(new Error(String(error))) : resolve(result as T)))
    })
  return {
    keys: () => ask<string[]>((reply) => storage.getKeys(reply)),
    get: (keys) => ask<Items>((reply) => storage.getItems(keys, reply)),
    set: async (key, value) => void (await ask<boolean>((reply) => storage.setItem(key, value, reply))),
    remove: async (keys) => void (await ask<boolean>((reply) => storage.removeItems(keys, reply))),
  }
}
