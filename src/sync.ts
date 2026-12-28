import { fromItems, load, merge, save, toItems, type Cloud, type Items } from './core/cloud'
import { historyStore, isHistory, isProgram, programStore, syncedKey } from './core/store'

const local = () => toItems(programStore.get(), historyStore.get())

const readBase = (): Items => {
  try {
    return JSON.parse(localStorage.getItem(syncedKey) ?? '{}')
  } catch {
    return {}
  }
}
const writeBase = (items: Items) => {
  try {
    localStorage.setItem(syncedKey, JSON.stringify(items))
  } catch {}
}

const readable = (key: string, value: string) => {
  try {
    const data: unknown = JSON.parse(value)
    return key === 'program' ? isProgram(data) : isHistory([data])
  } catch {
    return false
  }
}

async function pull(cloud: Cloud) {
  const remote = await load(cloud)
  const mine = local()
  // An entry from a newer version of the app stays in the cloud and changes nothing here.
  const known = Object.fromEntries(Object.keys(remote).flatMap((key) => (readable(key, remote[key]) ? [[key, remote[key]]] : mine[key] ? [[key, mine[key]]] : [])))
  const merged = merge(readBase(), mine, known)
  const { program, history } = fromItems(merged)
  if (program && merged.program !== mine.program) programStore.set(program)
  if (JSON.stringify(history) !== JSON.stringify(historyStore.get())) historyStore.set(history)
  await save(cloud, known, merged)
  writeBase(merged)
}

async function push(cloud: Cloud) {
  const now = local()
  await save(cloud, readBase(), now)
  writeBase(now)
}

/** Keeps a copy in the cloud. The promise resolves after the first exchange, failed or not. */
export function startSync(cloud: Cloud): Promise<void> {
  let ready = false
  let timer = 0
  let queue = Promise.resolve()
  // Without a connection the change stays on the phone and goes out with the next one.
  const next = () => (queue = queue.then(() => (ready ? push(cloud) : pull(cloud))).then(() => void (ready = true), () => {}))
  const later = () => {
    clearTimeout(timer)
    timer = window.setTimeout(next, 1000)
  }
  const first = next()
  programStore.subscribe(later)
  historyStore.subscribe(later)
  addEventListener('online', later)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'hidden' || !timer) return
    clearTimeout(timer)
    void next()
  })
  return first
}

export const isNewHere = () => programStore.get() === null
