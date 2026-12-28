import { exercise, firstAmount, isCardio, sameAmount } from '../data'
import { bestValue, lastSets, mainValue } from './history'
import type { DoneSet, History, Item, Session, Workout, WorkoutRecord } from './types'

/** Every function returns a new workout and never reads the clock: the caller passes the time. */

export const doneSets = (s: Session) => s.log.reduce((sum, sets) => sum + sets.length, 0)
export const elapsed = (s: Session, now: number) => (s.paused || now) - s.start
export const restLeft = (s: Session, now: number) => (s.restEnd ? s.restEnd - (s.paused || now) : 0)
export const holdLeft = (s: Session, now: number) => (s.hold ? s.hold.end - (s.paused || now) : 0)
export const isFull = (s: Session, at = s.at) => s.log[at].length >= s.items[at].sets

/** The nearest unfinished exercise starting from the current one, or -1. */
export function nextOpen(s: Session) {
  for (let k = 0; k < s.items.length; k++) {
    const i = (s.at + k) % s.items.length
    if (!isFull(s, i)) return i
  }
  return -1
}

/** Fills in weight and reps: from this workout, then the previous one, then the plan. Resets the countdown. */
export function fill(s: Session, history: History): Session {
  const item = s.items[s.at]
  const here = s.log[s.at]
  const last = lastSets(history, item.ex)
  const before = last[Math.min(here.length, last.length - 1)] as DoneSet | undefined
  const kg = exercise(item.ex).unit === 'kg' ? (here.at(-1)?.[0] ?? before?.[0] ?? null) : 0
  return { ...s, hold: undefined, kg, reps: before?.[1] ?? item.reps }
}

export function begin(workout: Workout, history: History, now: number): Session {
  const blank: Session = {
    workout: workout.id,
    title: workout.title,
    items: workout.items,
    log: workout.items.map(() => []),
    at: 0,
    start: now,
    paused: 0,
    restEnd: 0,
    restFor: 0,
    kg: null,
    reps: 0,
  }
  return fill(blank, history)
}

/** The rest goes on if the chosen exercise still has sets left. */
export const goTo = (s: Session, at: number, history: History) => fill({ ...s, at, restEnd: isFull(s, at) ? 0 : s.restEnd }, history)

export function resume(s: Session, now: number): Session {
  if (!s.paused) return s
  const away = now - s.paused
  return { ...s, start: s.start + away, restEnd: s.restEnd && s.restEnd + away, hold: s.hold && { start: s.hold.start + away, end: s.hold.end + away }, paused: 0 }
}

export const togglePause = (s: Session, now: number): Session => (s.paused ? resume(s, now) : { ...s, paused: now })

const withSets = (s: Session, at: number, sets: DoneSet[]): Session => ({ ...s, log: s.log.map((l, i) => (i === at ? sets : l)) })

/** Logs a set and starts the rest if anything is left to do. */
export function logSet(session: Session, history: History, now: number): Session {
  if (session.kg === null || isFull(session)) return session
  const s = resume(session, now)
  const next = withSets(s, s.at, [...s.log[s.at], [s.kg!, s.reps]])
  const rest = 1000 * s.items[s.at].rest
  const resting = nextOpen(next) >= 0 ? { restEnd: now + rest, restFor: rest } : { restEnd: 0, restFor: 0 }
  const after = { ...next, ...resting, hold: undefined, last: { time: now, active: elapsed(s, now) } }
  return isFull(after) ? after : fill(after, history)
}

/** Countdown of a timed set. A plank gets five seconds to take the position. */
export function startHold(session: Session, now: number): Session {
  const s = resume(session, now)
  const start = now + (isCardio(exercise(s.items[s.at].ex)) ? 0 : 5000)
  return { ...s, hold: { start, end: start + 1000 * s.reps } }
}

/** Stopped early: offers the time that was held. Before the countdown starts the time stays as it was. */
export function stopHold(s: Session, now: number): Session {
  if (!s.hold) return s
  const held = Math.floor(((s.paused || now) - s.hold.start) / 1000)
  return { ...s, hold: undefined, reps: held > 0 ? held : s.reps }
}

/** Whether this beats everything before, this workout included. */
export function isRecord(s: Session, history: History) {
  const { ex } = s.items[s.at]
  const was = bestValue(history, ex)
  if (was === null || s.kg === null) return false
  const value = mainValue(ex, [s.kg, s.reps])
  return value > was && s.items.every((item, i) => item.ex !== ex || s.log[i].every((set) => mainValue(ex, set) < value))
}

export function endRest(s: Session, history: History): Session {
  const at = nextOpen(s)
  // Same exercise: weight and reps are already there and may have been changed during the rest.
  return at < 0 || at === s.at ? { ...s, restEnd: 0 } : fill({ ...s, restEnd: 0, at }, history)
}

export function addRest(s: Session, ms: number, now: number): Session {
  if (!s.restEnd) return s
  const restEnd = s.restEnd + ms
  return { ...s, restEnd, restFor: Math.max(s.restFor, restEnd - (s.paused || now)) }
}

export function editSet(s: Session, at: number, k: number, set: DoneSet): Session {
  const next = withSets(s, at, s.log[at].map((old, i) => (i === k ? set : old)))
  return at === s.at && k === s.log[at].length - 1 && !isFull(s) ? { ...next, kg: set[0] } : next
}

/** The rest after a removed set is cancelled, everything else stays in place. */
export function removeSet(s: Session, at: number, k: number, history: History): Session {
  const latest = at === s.at && k === s.log[at].length - 1
  const next = { ...withSets(s, at, s.log[at].filter((_, i) => i !== k)), restEnd: latest ? 0 : s.restEnd }
  return at === s.at ? fill(next, history) : next
}

export function putBack(s: Session, at: number, k: number, set: DoneSet, history: History): Session {
  const next = withSets(s, at, s.log[at].toSpliced(k, 0, set))
  return at === s.at && !isFull(next) ? fill(next, history) : next
}

/** An extra set, in this workout only. */
export const moreSets = (s: Session, at: number, history: History): Session =>
  fill({ ...s, at, restEnd: 0, items: s.items.map((item, i) => (i === at ? { ...item, sets: s.log[at].length + 1 } : item)) }, history)

export const addItem = (s: Session, item: Item): Session => ({ ...s, items: [...s.items, item], log: [...s.log, []] })

/** Swaps an exercise in this workout only. A started one stays: its sets belong to it. */
export function swap(s: Session, at: number, ex: string, history: History): Session {
  if (s.log[at].length) return s
  const reps = sameAmount(exercise(s.items[at].ex), exercise(ex)) ? s.items[at].reps : firstAmount(exercise(ex))
  const next = { ...s, items: s.items.map((item, i) => (i === at ? { ...item, ex, reps } : item)) }
  return at === s.at ? fill(next, history) : next
}

const forgotten = 3 * 3600_000

export function toRecord(s: Session, now: number): WorkoutRecord {
  // Forgotten workout: it ended with the last set, not when someone remembered it.
  const late = s.last && now - s.last.time > forgotten ? s.last : null
  return {
    id: late ? late.time : now,
    title: s.title,
    seconds: Math.round((late ? late.active : elapsed(s, now)) / 1000),
    done: s.items.map((item, i) => ({ ex: item.ex, sets: s.log[i] })).filter((d) => d.sets.length),
  }
}
