import type { PresetProgram } from '../data/programs'
import { exercise, firstAmount, isCardio } from '../data'
import { toItems } from '../data/programs'
import type { Item, Program, Workout } from './types'

export const newId = () => Math.random().toString(36).slice(2, 10)

/** A new exercise with the usual sets and rest. */
export const fresh = (ex: string): Item => ({ ex, sets: isCardio(exercise(ex)) ? 1 : 3, reps: firstAmount(exercise(ex)), rest: 90 })

export const fromPreset = (preset: PresetProgram): Program =>
  preset.workouts.map(({ title, day, rows }) => ({ id: newId(), title, days: [day], items: toItems(rows) }))

export const workoutOn = (program: Program, day: number) => program.find((w) => w.days.includes(day))

/** Workouts in week order first, then those without a day. */
export const inWeekOrder = (program: Program) => [...program].sort((a, b) => Math.min(7, ...a.days) - Math.min(7, ...b.days))

export const change = (program: Program, id: string, update: (workout: Workout) => Workout): Program =>
  program.map((w) => (w.id === id ? update(w) : w))

export const changeItem = (workout: Workout, at: number, patch: Partial<Item>): Workout => ({
  ...workout,
  items: workout.items.map((item, i) => (i === at ? { ...item, ...patch } : item)),
})

export function moveItem(workout: Workout, from: number, to: number): Workout {
  if (to < 0 || to >= workout.items.length) return workout
  const items = [...workout.items]
  items.splice(to, 0, ...items.splice(from, 1))
  return { ...workout, items }
}

/** Puts a workout on a day or takes it off. Another workout on that day is taken off. */
export function toggleDay(program: Program, id: string, day: number): Program {
  return program.map((w) => {
    const has = w.days.includes(day)
    if (w.id === id && !has) return { ...w, days: [...w.days, day].sort() }
    return has ? { ...w, days: w.days.filter((d) => d !== day) } : w
  })
}

export const setsIn = (items: Item[]) => items.reduce((sum, item) => sum + item.sets, 0)

/** Rough duration: the rest plus the set itself, 45 seconds unless it is timed. Rounded to five minutes. */
export const minutes = (items: Item[]) => Math.max(5, Math.round(items.reduce((sum, i) => sum + i.sets * (i.rest + (exercise(i.ex).unit === 'sec' ? i.reps : 45)), 0) / 300) * 5)
