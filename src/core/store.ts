import { useSyncExternalStore } from 'react'
import { knownExercise } from '../data'
import { prefix } from './launch'
import type { History, Program, Session, Sex } from './types'

const version = 1
/** What the phone and the cloud had in common after the last sync. */
export const syncedKey = `${prefix}synced`
const obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

/** One value kept on the phone. */
function saved<T>(name: string, empty: T, valid: (value: unknown) => value is T & {}) {
  const key = `${prefix}${name}`
  const listeners = new Set<() => void>()
  const read = (text: string | null): T => {
    if (!text) return empty
    try {
      const box: unknown = JSON.parse(text)
      if (obj(box) && box.v === version && valid(box.data)) return box.data
    } catch {
      // See below: damaged data is set aside, not erased.
    }
    try {
      localStorage.setItem(`${key}:broken`, text)
      // Otherwise the loss would look like a deletion and reach the cloud copy.
      localStorage.removeItem(syncedKey)
    } catch {}
    return empty
  }
  const load = () => {
    try {
      return read(localStorage.getItem(key))
    } catch {
      return empty
    }
  }
  let value = load()
  const tell = () => listeners.forEach((listener) => listener())
  addEventListener('storage', (event) => {
    if (event.key !== key) return
    value = load()
    tell()
  })
  return {
    get: () => value,
    set(next: T) {
      value = next
      let ok = true
      try {
        if (next === null) localStorage.removeItem(key)
        else localStorage.setItem(key, JSON.stringify({ v: version, data: next }))
      } catch {
        ok = false
      }
      tell()
      return ok
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}

const isItem = (i: unknown) => obj(i) && typeof i.ex === 'string' && knownExercise(i.ex) && [i.sets, i.reps, i.rest].every(Number.isFinite)
const isSets = (sets: unknown) => Array.isArray(sets) && sets.every((s) => Array.isArray(s) && s.length === 2 && s.every(Number.isFinite))

export const isProgram = (v: unknown): v is Program =>
  Array.isArray(v) && v.every((w) => obj(w) && typeof w.id === 'string' && typeof w.title === 'string' && Array.isArray(w.days) && Array.isArray(w.items) && w.items.every(isItem))
export const isHistory = (v: unknown): v is History =>
  Array.isArray(v) &&
  v.every((r) => obj(r) && Number.isFinite(r.id) && typeof r.title === 'string' && Array.isArray(r.done) && r.done.every((d) => obj(d) && typeof d.ex === 'string' && knownExercise(d.ex) && isSets(d.sets)))
const isSession = (v: unknown): v is Session =>
  obj(v) && Array.isArray(v.items) && v.items.length > 0 && v.items.every(isItem) && Array.isArray(v.log) && v.log.length === v.items.length && v.log.every(isSets) && Number.isInteger(v.at) && (v.at as number) < v.items.length && Number.isFinite(v.start)

/** `null` means that no program has been chosen yet. */
export const programStore = saved<Program | null>('program', null, isProgram)
export const historyStore = saved<History>('history', [], isHistory)
export const sessionStore = saved<Session | null>('session', null, isSession)

export const isSex = (v: unknown): v is Sex => v === 'male' || v === 'female'
export const isLikes = (v: unknown): v is string[] => Array.isArray(v) && v.every((id) => typeof id === 'string')
/** Which figure shows the exercises. `null` means it was never picked. */
export const sexStore = saved<Sex | null>('sex', null, isSex)
/** Favourite exercises, the latest first. `null` means there never were any. */
export const likesStore = saved<string[] | null>('likes', null, isLikes)
/** Bars that differ from the usual one, by exercise. Depends on the gym, so it stays on the phone. */
export const barsStore = saved<Record<string, number>>('bars', {}, (v): v is Record<string, number> => obj(v) && Object.values(v).every(Number.isFinite))

type Store<T> = { get: () => T; subscribe: (listener: () => void) => () => void }
const use = <T>(store: Store<T>) => useSyncExternalStore(store.subscribe, store.get)

export const useProgram = () => use(programStore) ?? []
export const useHasProgram = () => use(programStore) !== null
export const useHistory = () => use(historyStore)
export const useSession = () => use(sessionStore)
export const useSex = () => use(sexStore) ?? 'male'
const none: string[] = []
export const useLikes = () => use(likesStore) ?? none
export const useBars = () => use(barsStore)
export function toggleLike(id: string) {
  const likes = likesStore.get() ?? none
  likesStore.set(likes.includes(id) ? likes.filter((like) => like !== id) : [id, ...likes])
}
