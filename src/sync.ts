import { fromItems, load, reconcile, save, toItems, type Cloud, type Items, type Kind } from './core/cloud'
import { historyStore, isHistory, isLikes, isProgram, isSex, likesStore, programStore, sexStore, syncedKey } from './core/store'

const local = () => toItems({ program: programStore.get(), history: historyStore.get(), sex: sexStore.get(), likes: likesStore.get() })

const readBase = (): Items => {
  try {
    return JSON.parse(localStorage.getItem(syncedKey) ?? '{}')
  } catch {
    return {}
  }
}
/** Kept in memory too, in case the phone has no space left to write it. */
let base = readBase()
const writeBase = (items: Items) => {
  base = items
  try {
    localStorage.setItem(syncedKey, JSON.stringify(items))
  } catch {}
}

const kind = (key: string, value: string): Kind => {
  try {
    const data: unknown = JSON.parse(value)
    const valid = key === 'program' ? isProgram(data) : key === 'sex' ? isSex(data) : key === 'likes' ? isLikes(data) : isHistory([data])
    return valid ? 'good' : 'foreign'
  } catch {
    return 'broken'
  }
}

/** Reads the cloud every time: another device may have changed it meanwhile. */
async function exchange(cloud: Cloud) {
  let remote = await load(cloud)
  if (Object.entries(remote).some(([key, value]) => kind(key, value) === 'broken')) {
    // Another device may be saving right now, so look again before writing over it.
    await new Promise((resolve) => setTimeout(resolve, 3000))
    remote = await load(cloud)
  }
  const mine = local()
  const { merged, before } = reconcile(base, mine, remote, kind)
  const { program, history, sex, likes } = fromItems(merged)
  if (program && merged.program !== mine.program) programStore.set(program)
  if (JSON.stringify(history) !== JSON.stringify(historyStore.get())) historyStore.set(history)
  if (merged.sex !== mine.sex) sexStore.set(sex)
  if (merged.likes !== mine.likes) likesStore.set(likes)
  await save(cloud, before, merged)
  writeBase(merged)
}

/** Keeps a copy in the cloud. The promise resolves after the first exchange, failed or not. */
export function startSync(cloud: Cloud): Promise<void> {
  let timer = 0
  let queue = Promise.resolve()
  // Without a connection the change stays on the phone and goes out with the next one.
  const next = () => {
    clearTimeout(timer)
    timer = 0
    return (queue = queue.then(() => exchange(cloud)).catch(() => {}))
  }
  const later = () => {
    clearTimeout(timer)
    timer = window.setTimeout(next, 1000)
  }
  const first = next()
  programStore.subscribe(later)
  historyStore.subscribe(later)
  sexStore.subscribe(later)
  likesStore.subscribe(later)
  addEventListener('online', later)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' || timer) void next()
  })
  return first
}

export const isNewHere = () => programStore.get() === null
