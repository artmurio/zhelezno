/** Telegram passes its launch data in the address hash. A reload loses it, so the user id is kept for the tab. */
const kept = 'zhelezno:telegram'

function read(): string | null {
  if (typeof location === 'undefined') return null
  try {
    const launch = new URLSearchParams(location.hash.slice(1))
    if (!launch.has('tgWebAppVersion')) return sessionStorage.getItem(kept)
    const user: { id?: number } = JSON.parse(new URLSearchParams(launch.get('tgWebAppData') ?? '').get('user') ?? '{}')
    const id = String(user.id ?? '')
    sessionStorage.setItem(kept, id)
    return id
  } catch {
    return null
  }
}

/** `null` outside Telegram, an empty string when Telegram did not name the user. */
export const telegramUser = read()

/** Two Telegram accounts on one phone share the browser storage, so each gets its own keys. */
export const prefix = telegramUser ? `zhelezno:${telegramUser}:` : 'zhelezno:'
