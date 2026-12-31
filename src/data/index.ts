import catalog from './catalog.json'
import guides from './guides.tsv?raw'
import type { Sex } from '../core/types'

export type Unit = 'kg' | 'reps' | 'sec'

export interface Exercise {
  id: string
  name: string
  /** `kg` is weight and reps, `reps` is reps only, `sec` is time. */
  unit: Unit
  /** How much the "+" button changes the weight. */
  step: number
  /** 2 if the weight is given for one hand and both are working. */
  hands: number
  gear: string
  frames: number
  muscles: { name: string; share: number }[]
  mistakes: { id: string; label: string; region: string }[]
  setup: string[]
  cues: string[]
  /** There is no female figure for it. */
  maleOnly?: boolean
}

const texts = new Map(
  guides
    .trim()
    .split('\n')
    .map((line) => {
      const [id, setup, cues] = line.split('\t')
      return [id, { setup: setup.split('|'), cues: cues.split('|') }]
    }),
)

export const exercises: Exercise[] = catalog.map((e) => ({
  ...e,
  unit: e.unit as Unit,
  ...(texts.get(e.id) ?? { setup: [], cues: [] }),
}))

const byId = new Map(exercises.map((e) => [e.id, e]))

export const knownExercise = (id: string) => byId.has(id)

export function exercise(id: string): Exercise {
  const found = byId.get(id)
  if (!found) throw new Error(`Нет упражнения ${id}`)
  return found
}

/** Exercises without a female figure show the male one. */
export const sexFor = (id: string, sex: Sex): Sex => (byId.get(id)?.maleOnly ? 'male' : sex)
export const poster = (id: string, sex: Sex) => `./posters/${sexFor(id, sex) === 'female' ? 'female/' : ''}${id}.webp`

/** The usual weight of the bar, or null if plates do not go on both sides of it. */
export function barFor(id: string) {
  const e = exercise(id)
  if (e.gear !== 'Barbell' || e.unit !== 'kg' || /landmine|meadows/.test(id)) return null
  return /^ez-bar|cambered/.test(id) ? 10 : /^trap-bar/.test(id) ? 25 : 20
}

const muscleNames: Record<string, string> = {
  Abductors: 'Отводящие мышцы',
  Adductors: 'Приводящие мышцы',
  Biceps: 'Бицепс',
  Calves: 'Икры',
  Chest: 'Грудь',
  Core: 'Пресс',
  Forearms: 'Предплечья',
  'Front Delts': 'Передняя дельта',
  Glutes: 'Ягодицы',
  Hamstrings: 'Задняя часть бедра',
  'Hip Flexors': 'Сгибатели бедра',
  Lats: 'Широчайшие',
  'Lower Back': 'Поясница',
  Neck: 'Шея',
  Obliques: 'Косые мышцы',
  Quads: 'Квадрицепс',
  'Rear Delts': 'Задняя дельта',
  'Side Delts': 'Средняя дельта',
  Tibialis: 'Передняя часть голени',
  Traps: 'Трапеции',
  Triceps: 'Трицепс',
  'Upper Back': 'Верх спины',
}
/** All muscles, in the order of the muscle map. */
export const muscles = Object.keys(muscleNames)
export const muscleName = (name: string) => muscleNames[name] ?? name

const gearNames: Record<string, string> = {
  Barbell: 'Штанга',
  Dumbbell: 'Гантели',
  Machine: 'Тренажёр',
  Cable: 'Блок',
  'Body weight': 'Без инвентаря',
  Kettlebell: 'Гиря',
  Suspension: 'Петли',
  Band: 'Резинка',
  Other: 'Другое',
}
export const gears = Object.keys(gearNames)
export const gearName = (name: string) => gearNames[name] ?? name

/** Running, swimming and the like: counted in minutes, not seconds. */
export const isCardio = (e: Exercise) => e.unit === 'sec' && e.step === 60

/** How many reps, seconds or minutes to offer at first. */
export const firstAmount = (e: Exercise) => (isCardio(e) ? 600 : e.unit === 'sec' ? 30 : 10)

/** Whether the amount can move from one exercise to another: 10 reps and 10 seconds are different things. */
export const sameAmount = (a: Exercise, b: Exercise) => (a.unit === 'sec') === (b.unit === 'sec') && isCardio(a) === isCardio(b)

export const groups: { title: string; muscles: string[] }[] = [
  { title: 'Ноги', muscles: ['Quads', 'Hamstrings', 'Glutes', 'Calves', 'Adductors', 'Abductors', 'Tibialis', 'Hip Flexors'] },
  { title: 'Спина', muscles: ['Upper Back', 'Lats', 'Lower Back', 'Traps', 'Neck'] },
  { title: 'Грудь', muscles: ['Chest'] },
  { title: 'Плечи', muscles: ['Front Delts', 'Side Delts', 'Rear Delts'] },
  { title: 'Руки', muscles: ['Biceps', 'Triceps', 'Forearms'] },
  { title: 'Пресс', muscles: ['Core', 'Obliques'] },
  { title: 'Кардио', muscles: [] },
]

/** The larger the number, the more muscle work in common. 0 means a different main muscle. */
function likeness(a: Exercise, b: Exercise) {
  if (a.muscles[0].name !== b.muscles[0].name || isCardio(a) !== isCardio(b)) return 0
  const shares = new Map(b.muscles.map((m) => [m.name, m.share]))
  return a.muscles.reduce((sum, m) => sum + Math.min(m.share, shares.get(m.name) ?? 0), 0)
}

/** Exercises for the same muscles, the most similar first. */
export function similar(id: string): Exercise[] {
  const target = exercise(id)
  return exercises
    .filter((e) => e.id !== id && likeness(target, e) > 0)
    .sort((a, b) => likeness(target, b) - likeness(target, a))
}

/** The weight to start from when the exercise is done for the first time. */
export function firstWeight({ gear, step }: Exercise) {
  if (gear === 'Barbell') return 20
  if (gear === 'Kettlebell') return 8
  return gear === 'Dumbbell' ? Math.ceil(4 / step) * step : 10
}

/** Weights on the wheel. Finer than the "+" and "−" steps: gyms have 12.5 kg dumbbells and 23 kg plates. */
export function weightsFor({ step }: Exercise, now: number): number[] {
  const light = step <= 2
  const top = Math.max(light ? 100 : 400, now)
  const every = (by: number) => Array.from({ length: Math.floor(top / by) + 1 }, (_, i) => i * by)
  return [...new Set([...every(light ? 0.5 : 1), ...every(step), ...every(2.5), now])].sort((a, b) => a - b)
}
