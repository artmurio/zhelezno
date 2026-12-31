/** An exercise in the program. For a plank `reps` are seconds. */
export interface Item {
  ex: string
  sets: number
  reps: number
  /** Rest after a set, in seconds. */
  rest: number
}

export interface Workout {
  id: string
  title: string
  /** 0 is Monday. A day has at most one workout. */
  days: number[]
  items: Item[]
}

export type Program = Workout[]

/** Weight in kilograms (0 if there is none) and reps or seconds. */
export type DoneSet = [kg: number, reps: number]

export interface Session {
  workout: string
  title: string
  /** A copy of the plan: editing the program does not change a started workout. */
  items: Item[]
  /** Sets done, one list for each exercise in `items`. */
  log: DoneSet[][]
  /** Index of the current exercise. */
  at: number
  /** Start in ms. A pause shifts it forward, so this is "now minus duration". */
  start: number
  /** When pause was pressed, or 0. A workout is created on pause: the clock starts with the first exercise. */
  paused: number
  /** When the rest ends, or 0. */
  restEnd: number
  /** Full length of this rest in ms, for the bar. */
  restFor: number
  /** A timed set in progress: when it started (after the preparation) and when it ends. */
  hold?: { start: number; end: number }
  /** What will be logged next. `null` means that no weight has been picked yet. */
  kg: number | null
  reps: number
  /** Index of the exercise started with the button. One with logged sets counts as started anyway. */
  begun?: number
  /** The planned time of a timed set that was stopped early: `reps` holds the time that was held. */
  goal?: number
  /** When the last set was logged and how long the workout had been going by then. */
  last?: { time: number; active: number }
}

export interface WorkoutRecord {
  /** End time in ms. Also the date of the record. */
  id: number
  title: string
  seconds: number
  done: { ex: string; sets: DoneSet[] }[]
}

export type Sex = 'male' | 'female'

/** From old records to new ones. */
export type History = WorkoutRecord[]
