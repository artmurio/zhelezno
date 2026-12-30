import { exercise, isCardio } from '../data'
import { addDays, sameDay, startOfWeek } from './dates'
import type { DoneSet, History, WorkoutRecord } from './types'

/** The main number of a set: weight, or reps or seconds when there is no weight. */
export const mainValue = (ex: string, [kg, reps]: DoneSet) => (exercise(ex).unit === 'kg' ? kg : reps)

export function bestSet(ex: string, sets: DoneSet[]): DoneSet | null {
  return sets.reduce<DoneSet | null>((best, set) => {
    if (!best) return set
    const [a, b] = [mainValue(ex, set), mainValue(ex, best)]
    return a > b || (a === b && set[1] > best[1]) ? set : best
  }, null)
}

export interface Entry {
  time: number
  sets: DoneSet[]
  best: DoneSet
}

export function entries(history: History, ex: string): Entry[] {
  return history.flatMap((record) => {
    const sets = record.done.filter((d) => d.ex === ex).flatMap((d) => d.sets)
    const best = bestSet(ex, sets)
    return best ? [{ time: record.id, sets, best }] : []
  })
}

/** Sets from the previous workout. */
export const lastSets = (history: History, ex: string): DoneSet[] => entries(history, ex).at(-1)?.sets ?? []

export function bestValue(history: History, ex: string): number | null {
  const values = entries(history, ex).map((e) => mainValue(ex, e.best))
  return values.length ? Math.max(...values) : null
}

export const volumeOf = (ex: string, sets: DoneSet[]) => sets.reduce((sum, [kg, reps]) => sum + (exercise(ex).unit === 'kg' ? kg * reps * exercise(ex).hands : 0), 0)
export const volume = (record: Pick<WorkoutRecord, 'done'>) => record.done.reduce((sum, { ex, sets }) => sum + volumeOf(ex, sets), 0)
export const setCount = (record: Pick<WorkoutRecord, 'done'>) => record.done.reduce((sum, { sets }) => sum + sets.length, 0)

export interface Win {
  ex: string
  was: number
  now: number
}

/** Personal records of a workout against everything before it. The first time is not a record. */
export function wins(history: History, record: WorkoutRecord): Win[] {
  const before = history.filter((r) => r.id < record.id)
  return [...new Set(record.done.map((d) => d.ex))].flatMap((ex) => {
    const was = bestValue(before, ex)
    const best = bestSet(ex, record.done.filter((d) => d.ex === ex).flatMap((d) => d.sets))
    const now = best && mainValue(ex, best)
    return was !== null && now !== null && now > was ? [{ ex, was, now }] : []
  })
}

/** The latest personal record of each exercise, the newest first. */
export function latestWins(history: History): (Win & { time: number })[] {
  const best = new Map<string, number>()
  const found = new Map<string, Win & { time: number }>()
  for (const record of history) {
    for (const ex of new Set(record.done.map((d) => d.ex))) {
      const top = bestSet(ex, record.done.filter((d) => d.ex === ex).flatMap((d) => d.sets))
      if (!top) continue
      const now = mainValue(ex, top)
      const was = best.get(ex)
      if (was !== undefined && now > was) found.set(ex, { ex, was, now, time: record.id })
      best.set(ex, Math.max(now, was ?? now))
    }
  }
  return [...found.values()].sort((a, b) => b.time - a.time)
}

/** Changes a set in a record, adds one after the last, or removes it when `set` is missing. An empty exercise leaves the record. */
export const changeRecord = (record: WorkoutRecord, at: number, k: number, set?: DoneSet): WorkoutRecord => ({
  ...record,
  done: record.done.map((d, i) => (i === at ? { ...d, sets: set ? d.sets.toSpliced(k, 1, set) : d.sets.toSpliced(k, 1) } : d)).filter((d) => d.sets.length),
})

export const recordsOn = (history: History, day: Date) => history.filter((r) => sameDay(r.id, day))

export interface Week {
  start: Date
  kg: number
}

/** The last weeks, the current one at the end. */
export function weeks(history: History, now: number, amount = 8): Week[] {
  const current = startOfWeek(now)
  return Array.from({ length: amount }, (_, i) => {
    const start = addDays(current, 7 * (i + 1 - amount))
    const end = addDays(start, 7).getTime()
    const kg = history.filter((r) => r.id >= start.getTime() && r.id < end).reduce((sum, r) => sum + volume(r), 0)
    return { start, kg }
  })
}

export interface Work {
  /** Sets where the muscle does most of the work. */
  main: number
  /** Sets where it helps another muscle. Running and the like count here. */
  help: number
  /** Main and helping sets together, by the share of the muscle. */
  load: number
}

/** What each muscle did during the week that starts on this day. */
export function muscleWork(history: History, start: Date): Record<string, Work> {
  const end = addDays(start, 7).getTime()
  const work: Record<string, Work> = {}
  for (const { id, done } of history) {
    if (id < start.getTime() || id >= end) continue
    for (const { ex, sets } of done) {
      const e = exercise(ex)
      e.muscles.forEach(({ name, share }, i) => {
        const muscle = (work[name] ??= { main: 0, help: 0, load: 0 })
        muscle[i || isCardio(e) ? 'help' : 'main'] += sets.length
        muscle.load += sets.length * share
      })
    }
  }
  return work
}

/** All exercises in the history, the latest first. */
export function practised(history: History): string[] {
  return [...new Set([...history].reverse().flatMap((r) => r.done.filter((d) => d.sets.length).map((d) => d.ex)))]
}

/** Entries for two months and the gain of the main number over that time. After a long break, the latest entries. */
export function trend(history: History, ex: string, now: number) {
  const from = addDays(new Date(now), -60).getTime()
  const all = entries(history, ex)
  const recent = all.filter((e) => e.time >= from)
  const points = recent.length > 1 ? recent : all.slice(-8)
  const values = points.map((e) => mainValue(ex, e.best))
  return { points, gain: values.length ? values[values.length - 1] - values[0] : 0 }
}
