import { exercise, firstAmount, isCardio, sameAmount } from '../data'
import { bestValue, entries, lastSets, mainValue } from './history'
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

/** What to do next: the first set takes the weight from the previous workout and the reps from the plan, the others repeat the set before. */
function offer(s: Session, history: History): [kg: number | null, reps: number] {
  const { ex, reps } = s.items[s.at]
  const { unit } = exercise(ex)
  const last = lastSets(history, ex)
  const here = s.log[s.at]
  const done = here.at(-1)
  if (unit === 'sec') return [0, reps]
  if (!done) return [unit === 'kg' ? (last[0]?.[0] ?? null) : 0, reps]
  // The weight went up or down last time and today follows it so far: offer the next step, weight and reps together.
  const step = last[here.length] as DoneSet | undefined
  return step && step[0] !== done[0] && here.every(([kg], k) => kg === last[k][0]) ? step : done
}

export type Advice =
  /** Every set reached the planned reps: time for the next weight. */
  | { kind: 'more'; kg: number }
  /** Some sets fell short: the same weight until all of them reach the plan. */
  | { kind: 'same'; kg: number; reps: number }
  /** The next weight is a big jump: first a couple of reps more with this one. */
  | { kind: 'reps'; kg: number; reps: number }

/** After a break this long the old weight is enough of a task. */
const longBreak = 21 * 864e5

/** What weight to take today, judging by the previous workout. Only for the first set and only when all sets had the same weight. */
export function advise(s: Session, history: History, now: number): Advice | null {
  const { ex, sets, reps } = s.items[s.at]
  const { unit, step } = exercise(ex)
  const last = entries(history, ex).at(-1)
  if (unit !== 'kg' || s.log[s.at].length || !last || now - last.time > longBreak) return null
  const kg = last.sets[0][0]
  if (!kg || last.sets.length < sets || last.sets.some((set) => set[0] !== kg)) return null
  const least = Math.min(...last.sets.map((set) => set[1]))
  if (least < reps) return { kind: 'same', kg, reps }
  const enough = step > 0.1 * kg ? reps + 2 : reps
  return least < enough ? { kind: 'reps', kg, reps: enough } : { kind: 'more', kg: Math.round((kg + step) * 100) / 100 }
}

/** Fills in weight and reps. Resets the countdown. */
export function fill(s: Session, history: History): Session {
  const [kg, reps] = offer(s, history)
  return { ...s, hold: undefined, goal: undefined, kg, reps }
}

/** After a correction: what was picked by hand and a running countdown stay, the rest is filled in again. */
function refill(was: Session, next: Session, history: History): Session {
  if (next.at !== was.at || isFull(next)) return next
  const [kg, reps] = offer(was, history)
  const picked = was.hold || was.goal || was.kg !== kg || was.reps !== reps
  return picked && !isFull(was) ? next : fill(next, history)
}

export function begin(workout: Workout, history: History, now: number): Session {
  const blank: Session = {
    workout: workout.id,
    title: workout.title,
    items: workout.items,
    log: workout.items.map(() => []),
    at: 0,
    start: now,
    paused: now,
    restEnd: 0,
    restFor: 0,
    kg: null,
    reps: 0,
  }
  return fill(blank, history)
}

/** The clock has not started yet. */
export const isNew = (s: Session) => s.paused > 0 && s.paused === s.start

/** Timed sets have a button of their own, everything else waits for the start: first the weight, then the work. */
export const isBegun = (s: Session, at = s.at) => s.begun === at || s.log[at].length > 0 || exercise(s.items[at].ex).unit === 'sec'

export const beginExercise = (s: Session, now: number): Session => (s.kg === null ? s : { ...resume(s, now), begun: s.at })

/** The rest goes on if the chosen exercise still has sets left. */
export function goTo(s: Session, at: number, history: History): Session {
  if (at === s.at && !isFull(s)) return s
  return fill({ ...s, at, restEnd: isFull(s, at) ? 0 : s.restEnd }, history)
}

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
  const after = { ...next, ...resting, hold: undefined, goal: undefined, last: { time: now, active: elapsed(s, now) } }
  return isFull(after) ? after : fill(after, history)
}

/** Countdown of a timed set. A plank gets five seconds to take the position. */
export function startHold(session: Session, now: number): Session {
  const s = resume(session, now)
  const start = now + (isCardio(exercise(s.items[s.at].ex)) ? 0 : 5000)
  // After an early stop the next try is for the planned time again.
  const reps = s.goal ?? s.reps
  return { ...s, reps, goal: undefined, hold: { start, end: start + 1000 * reps } }
}

/** Stopped early: offers the time that was held. Before the countdown starts the time stays as it was. */
export function stopHold(s: Session, now: number): Session {
  if (!s.hold) return s
  const held = Math.floor(((s.paused || now) - s.hold.start) / 1000)
  return held > 0 ? { ...s, hold: undefined, reps: held, goal: s.reps } : { ...s, hold: undefined }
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

export const editSet = (s: Session, at: number, k: number, set: DoneSet, history: History): Session =>
  at === s.at ? refill(s, withSets(s, at, s.log[at].with(k, set)), history) : withSets(s, at, s.log[at].with(k, set))

/** The rest after a removed set is cancelled, everything else stays in place. */
export function removeSet(s: Session, at: number, k: number, history: History): Session {
  const latest = at === s.at && k === s.log[at].length - 1
  const next = { ...withSets(s, at, s.log[at].filter((_, i) => i !== k)), restEnd: latest ? 0 : s.restEnd }
  return at === s.at ? refill(s, next, history) : next
}

export function putBack(s: Session, at: number, k: number, set: DoneSet, history: History): Session {
  const next = withSets(s, at, s.log[at].toSpliced(k, 0, set))
  return at === s.at ? refill(s, next, history) : next
}

/** An extra set, in this workout only. */
export const moreSets = (s: Session, at: number, history: History): Session =>
  fill({ ...s, at, restEnd: 0, items: s.items.map((item, i) => (i === at ? { ...item, sets: s.log[at].length + 1 } : item)) }, history)

export const addItem = (s: Session, item: Item): Session => ({ ...s, items: [...s.items, item], log: [...s.log, []] })

/** Swaps an exercise in this workout only. A started one stays: its sets belong to it. */
export function swap(s: Session, at: number, ex: string, history: History): Session {
  if (s.log[at].length) return s
  const reps = sameAmount(exercise(s.items[at].ex), exercise(ex)) ? s.items[at].reps : firstAmount(exercise(ex))
  const next = { ...s, begun: s.begun === at ? undefined : s.begun, items: s.items.map((item, i) => (i === at ? { ...item, ex, reps } : item)) }
  return at === s.at ? fill(next, history) : next
}

/** Takes an untouched exercise out of this workout. */
export function removeItem(s: Session, at: number, history: History): Session {
  if (s.log[at].length || s.items.length < 2) return s
  const { begun } = s
  const next: Session = {
    ...s,
    items: s.items.toSpliced(at, 1),
    log: s.log.toSpliced(at, 1),
    at: Math.min(at < s.at ? s.at - 1 : s.at, s.items.length - 2),
    begun: begun === undefined || begun === at ? undefined : begun > at ? begun - 1 : begun,
  }
  const open = nextOpen(next)
  if (open < 0) return { ...next, restEnd: 0, hold: undefined }
  return at === s.at ? fill({ ...next, at: open }, history) : next
}

const long = 3 * 3600_000

/** Nothing has happened for hours: most likely the workout was left without finishing it. */
export const isForgotten = (s: Session, now: number) => !s.hold && now - (s.last?.time ?? s.start) > long

/** Goes on with a forgotten workout: the hours away do not count. */
export const carryOn = (s: Session, now: number): Session => ({ ...s, start: now - (s.last?.active ?? 0), paused: 0, restEnd: 0, last: s.last && { ...s.last, time: now } })

export function toRecord(s: Session, now: number): WorkoutRecord {
  // Forgotten workout: it ended with the last set, not when someone remembered it.
  const late = s.last && now - s.last.time > long ? s.last : null
  return {
    id: late ? late.time : now,
    title: s.title,
    seconds: Math.round((late ? late.active : elapsed(s, now)) / 1000),
    done: s.items.map((item, i) => ({ ex: item.ex, sets: s.log[i] })).filter((d) => d.sets.length),
  }
}
