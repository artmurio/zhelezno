import { round } from './format'
import type { DoneSet } from './types'

/** Plates found in nearly every gym, for one side of the bar. */
const plates = [20, 15, 10, 5, 2.5, 1.25]

export interface Loading {
  /** Plates for one side, the heaviest first. */
  side: number[]
  /** What could not be made up with plates, for the whole bar. Negative if the bar alone is heavier. */
  rest: number
}

export function loading(kg: number, bar: number): Loading {
  const side: number[] = []
  let left = round((kg - bar) / 2)
  for (const plate of plates) {
    while (left >= plate) {
      side.push(plate)
      left = round(left - plate)
    }
  }
  return { side, rest: round(2 * left) }
}

/** Warm-up before the working weight: the empty bar, then a half and three quarters of the weight. */
export function warmUp(kg: number, bar: number): DoneSet[] {
  if (kg < 1.5 * bar) return []
  const steps: [part: number, reps: number][] = [[0.5, 8], [0.75, 5], ...(kg >= 100 ? [[0.9, 2] as [number, number]] : [])]
  const sets = steps.map(([part, reps]): DoneSet => [2.5 * Math.round((part * kg) / 2.5), reps])
  return [[bar, 10], ...sets.filter(([weight]) => weight > bar && weight < kg)]
}
