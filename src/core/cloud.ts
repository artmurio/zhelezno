import type { History, Program, WorkoutRecord } from './types'

/** Everything worth keeping, one entry for the program and one for each finished workout. */
export type Items = Record<string, string>

/** Key-value storage of Telegram. Values are limited to 4096 characters. */
export interface Cloud {
  keys: () => Promise<string[]>
  get: (keys: string[]) => Promise<Items>
  set: (key: string, value: string) => Promise<void>
  remove: (keys: string[]) => Promise<void>
}

export function toItems(program: Program | null, history: History): Items {
  const items: Items = {}
  if (program) items.program = JSON.stringify(program)
  for (const record of history) items[`h_${record.id}`] = JSON.stringify(record)
  return items
}

export function fromItems(items: Items): { program: Program | null; history: History } {
  const history = Object.keys(items)
    .filter((key) => key.startsWith('h_'))
    .map((key) => JSON.parse(items[key]) as WorkoutRecord)
    .sort((a, b) => a.id - b.id)
  return { program: items.program ? JSON.parse(items.program) : null, history }
}

const keysOf = (...all: Items[]) => new Set(all.flatMap((items) => Object.keys(items)))

/** `base` is what both sides had after the last sync. Whoever changed an entry wins, the phone wins over the cloud. */
export function merge(base: Items, local: Items, remote: Items): Items {
  const merged: Items = {}
  for (const key of keysOf(local, remote)) {
    const untouched = local[key] === base[key] || (key === 'program' && !local.program)
    const value = untouched ? remote[key] : local[key]
    if (value !== undefined) merged[key] = value
  }
  return merged
}

const size = 2000
const split = (value: string) => value.match(new RegExp(`[\\s\\S]{1,${size}}`, 'gu')) ?? ['']

export async function load(cloud: Cloud): Promise<Items> {
  const keys = await cloud.keys()
  const parts: Items = {}
  for (let i = 0; i < keys.length; i += 100) Object.assign(parts, await cloud.get(keys.slice(i, i + 100)))
  const items: Items = {}
  for (const key of keys) {
    const head = /^(\d+)~([\s\S]*)$/.exec(parts[key] ?? '')
    if (key.includes('-') || !head) continue
    const rest = Array.from({ length: Number(head[1]) - 1 }, (_, i) => parts[`${key}-${i + 1}`])
    if (!rest.includes(undefined as never)) items[key] = head[2] + rest.join('')
  }
  return items
}

/** Sends only what differs. The first part goes last, so an interrupted write never looks complete. */
export async function save(cloud: Cloud, before: Items, after: Items) {
  const gone: string[] = []
  for (const key of keysOf(before, after)) {
    if (before[key] === after[key]) continue
    const now = after[key] === undefined ? [] : split(after[key])
    const was = before[key] === undefined ? 0 : split(before[key]).length
    for (let i = now.length - 1; i >= 0; i--) await cloud.set(i ? `${key}-${i}` : key, i ? now[i] : `${now.length}~${now[0]}`)
    for (let i = now.length; i < was; i++) gone.push(i ? `${key}-${i}` : key)
  }
  if (gone.length) await cloud.remove(gone)
}
