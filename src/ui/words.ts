import { exercise, gearName, muscleName, type Exercise } from '../data'
import { clock, count, num, timeText } from '../core/format'
import { mainValue } from '../core/history'
import type { DoneSet, Item } from '../core/types'

const repsText = (n: number) => count(n, 'повтор', 'повтора', 'повторов')

/** "60 × 8", "12" or "0:30". */
export const setShort = (ex: string, [kg, reps]: DoneSet) =>
  ({ kg: `${num(kg)} × ${reps}`, reps: String(reps), sec: clock(reps) })[exercise(ex).unit]

/** "60 kg × 8", "12 reps" or "30 s". */
export const setLong = (ex: string, [kg, reps]: DoneSet) =>
  ({ kg: `${num(kg)} кг × ${reps}`, reps: repsText(reps), sec: timeText(reps) })[exercise(ex).unit]

/** Time has no unit: "30:00" is clear on its own. */
export const unitText = (ex: string) => ({ kg: 'кг', reps: 'повт.', sec: '' })[exercise(ex).unit]
export const valueText = (ex: string, value: number) => (exercise(ex).unit === 'sec' ? clock(value) : num(value))
export const mainText = (ex: string, set: DoneSet) => valueText(ex, mainValue(ex, set))

/** "3 × 8, rest 1:30". */
export const planText = ({ ex, sets, reps, rest }: Item) => `${sets} × ${exercise(ex).unit === 'sec' ? timeText(reps) : reps}, отдых ${clock(rest)}`

/** "Lats · Cable". */
export const aboutText = (e: Exercise) => `${muscleName(e.muscles[0].name)} · ${gearName(e.gear)}`
