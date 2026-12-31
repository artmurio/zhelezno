import type { History, Program, Sex, WorkoutRecord } from './types'

/** Everything worth keeping: the program, each finished workout, the figure and the favourites. */
export type Items = Record<string, string>

/** Key-value storage of Telegram. Values are limited to 4096 characters. */
export interface Cloud {
  keys: () => Promise<string[]>
  get: (keys: string[]) => Promise<Items>
  set: (key: string, value: string) => Promise<void>
  remove: (keys: string[]) => Promise<void>
}

export interface Kept {
  program: Program | null
  history: History
  sex: Sex | null
  likes: string[] | null
}

export function toItems({ program, history, sex, likes }: Kept): Items {
  const items: Items = {}
  if (program) items.program = JSON.stringify(program)
  if (sex) items.sex = JSON.stringify(sex)
  if (likes) items.likes = JSON.stringify(likes)
  for (const record of history) items[`h_${record.id}`] = JSON.stringify(record)
  return items
}

export function fromItems(items: Items): Kept {
  const history = Object.keys(items)
    .filter((key) => key.startsWith('h_'))
    .map((key) => JSON.parse(items[key]) as WorkoutRecord)
    .sort((a, b) => a.id - b.id)
  const read = (key: string) => (items[key] ? JSON.parse(items[key]) : null)
  return { program: read('program'), history, sex: read('sex'), likes: read('likes') }
}

const keysOf = (...all: Items[]) => new Set(all.flatMap((items) => Object.keys(items)))

/** Favourites added on either side stay, those removed on either side go. */
function mergeLikes(base = '[]', local: string, remote: string) {
  const [was, mine, theirs] = [base, local, remote].map((text) => JSON.parse(text) as string[])
  const all = [...new Set([...mine, ...theirs])]
  return JSON.stringify(all.filter((id) => !was.includes(id) || (mine.includes(id) && theirs.includes(id))))
}

/**
 * `base` is what both sides had after the last sync. Whoever changed an entry wins, the phone wins over the cloud.
 * Before the first sync the saved program wins: the one on a new phone was picked only because the cloud was slow.
 */
export function merge(base: Items, local: Items, remote: Items): Items {
  const merged: Items = {}
  const first = !Object.keys(base).length
  for (const key of keysOf(local, remote)) {
    const untouched = local[key] === base[key] || (key === 'program' && (!local.program || (first && !!remote.program)))
    const both = key === 'likes' && local[key] !== undefined && remote[key] !== undefined && local[key] !== remote[key]
    const value = both ? mergeLikes(base[key], local[key], remote[key]) : untouched ? remote[key] : local[key]
    if (value !== undefined) merged[key] = value
  }
  return merged
}

/** `foreign` was written by a newer version of the app, `broken` by a save that was interrupted. */
export type Kind = 'good' | 'foreign' | 'broken'

/** What to keep and what to compare it with when saving. A foreign entry stays in the cloud as it is, a broken one is written again. */
export function reconcile(base: Items, mine: Items, remote: Items, kind: (key: string, value: string) => Kind) {
  const known: Items = {}
  const before: Items = {}
  for (const [key, value] of Object.entries(remote)) {
    const is = kind(key, value)
    if (is === 'good') known[key] = before[key] = value
    else if (mine[key] !== undefined) {
      known[key] = mine[key]
      before[key] = is === 'broken' ? value : mine[key]
    }
  }
  return { merged: merge(base, mine, known), before }
}

const size = 2000
const split = (value: string) => value.match(new RegExp(`[\\s\\S]{1,${size}}`, 'gu')) ?? ['']

/** An entry with a missing part comes back empty. */
export async function load(cloud: Cloud): Promise<Items> {
  const keys = await cloud.keys()
  const parts: Items = {}
  for (let i = 0; i < keys.length; i += 100) Object.assign(parts, await cloud.get(keys.slice(i, i + 100)))
  const items: Items = {}
  for (const key of keys) {
    const head = /^(\d+)~([\s\S]*)$/.exec(parts[key] ?? '')
    if (key.includes('-') || !head) continue
    const rest = Array.from({ length: Number(head[1]) - 1 }, (_, i) => parts[`${key}-${i + 1}`])
    items[key] = rest.includes(undefined as never) ? '' : head[2] + rest.join('')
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
