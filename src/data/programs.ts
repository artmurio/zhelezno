import type { Item } from '../core/types'

/** Exercise, sets, reps (or seconds), rest in seconds. */
type Row = [ex: string, sets: number, reps: number, rest: number]

export interface PresetWorkout {
  title: string
  /** 0 is Monday. */
  day: number
  rows: Row[]
}

export interface PresetProgram {
  id: string
  title: string
  about: string
  workouts: PresetWorkout[]
}

export const toItems = (rows: Row[]): Item[] => rows.map(([ex, sets, reps, rest]) => ({ ex, sets, reps, rest }))

const legs: Row[] = [
  ['barbell-squat', 3, 8, 150],
  ['barbell-romanian-deadlift', 3, 10, 120],
  ['machine-leg-press', 3, 12, 120],
  ['lying-leg-curl', 3, 12, 75],
  ['standing-calf-raise-machine', 3, 15, 60],
]

const fullBody: Row[] = [
  ['dumbbell-goblet-squat', 3, 10, 120],
  ['dumbbell-bench-press', 3, 10, 90],
  ['lat-pulldown', 3, 10, 90],
  ['lying-leg-curl', 3, 12, 75],
  ['front-plank-on-elbows', 3, 30, 60],
]

const chest: Row[] = [
  ['barbell-bench-press', 4, 8, 150],
  ['dumbbell-incline-bench-press', 3, 10, 90],
  ['cable-pec-fly', 3, 12, 60],
  ['cable-rope-pushdown', 3, 12, 60],
  ['dumbbell-seated-overhead-tricep-extension', 3, 12, 60],
]

const back: Row[] = [
  ['lat-pulldown', 4, 10, 90],
  ['chest-supported-dumbbell-row', 3, 10, 90],
  ['straight-arm-lat-pulldown', 3, 12, 60],
  ['dumbbell-incline-curl', 3, 10, 75],
  ['dumbbell-hammer-curl', 3, 12, 60],
]

export const programs: PresetProgram[] = [
  {
    id: 'full',
    title: 'Фулбоди',
    about: 'Всё тело за тренировку. Новичкам и после перерыва',
    workouts: [
      { title: 'Фулбоди: присед', day: 0, rows: fullBody },
      {
        title: 'Фулбоди: жим ногами',
        day: 2,
        rows: [
          ['machine-leg-press', 3, 12, 120],
          ['machine-seated-cable-row', 3, 10, 90],
          ['dumbbell-seated-overhead-press', 3, 10, 90],
          ['back-extension', 3, 12, 60],
          ['crunches', 3, 15, 60],
        ],
      },
      {
        title: 'Фулбоди: тяга',
        day: 4,
        rows: [
          ['dumbbell-stiff-leg-deadlift', 3, 10, 120],
          ['machine-chest-press', 3, 10, 90],
          ['chest-supported-dumbbell-row', 3, 10, 90],
          ['machine-leg-extension', 3, 12, 60],
          ['dumbbell-lateral-raise', 3, 12, 60],
        ],
      },
    ],
  },
  {
    id: 'upper-lower',
    title: 'Верх/низ',
    about: 'Верх и низ тела по два раза в неделю. Тем, кто уже занимается',
    workouts: [
      {
        title: 'Верх: жим лёжа',
        day: 0,
        rows: [
          ['barbell-bench-press', 4, 8, 150],
          ['barbell-bent-over-row', 4, 8, 120],
          ['dumbbell-seated-overhead-press', 3, 10, 90],
          ['lat-pulldown', 3, 10, 90],
          ['dumbbell-curl', 3, 12, 60],
          ['cable-rope-pushdown', 3, 12, 60],
        ],
      },
      { title: 'Низ: присед', day: 1, rows: legs },
      {
        title: 'Верх: жим гантелей',
        day: 3,
        rows: [
          ['dumbbell-incline-bench-press', 4, 10, 90],
          ['machine-seated-cable-row', 4, 10, 90],
          ['dumbbell-lateral-raise', 3, 15, 60],
          ['cable-rope-face-pulls', 3, 15, 60],
          ['dumbbell-hammer-curl', 3, 12, 60],
          ['dumbbell-seated-overhead-tricep-extension', 3, 12, 60],
        ],
      },
      {
        title: 'Низ: становая',
        day: 4,
        rows: [
          ['barbell-deadlift', 3, 5, 180],
          ['barbell-hip-thrust', 3, 10, 120],
          ['dumbbell-bulgarian-split-squat', 3, 10, 90],
          ['machine-leg-extension', 3, 12, 60],
          ['hanging-knee-raises', 3, 12, 60],
        ],
      },
    ],
  },
  {
    id: 'ppl',
    title: 'Тяни-толкай-ноги',
    about: 'Тяги, жимы и ноги в разные дни. Тем, кто уже занимается',
    workouts: [
      {
        title: 'Тяни: спина и бицепс',
        day: 0,
        rows: [
          ['barbell-bent-over-row', 4, 8, 120],
          ['lat-pulldown', 3, 10, 90],
          ['machine-seated-cable-row', 3, 10, 90],
          ['cable-rope-face-pulls', 3, 15, 60],
          ['barbell-curl', 3, 10, 60],
        ],
      },
      {
        title: 'Толкай: грудь и плечи',
        day: 2,
        rows: [
          ['barbell-bench-press', 4, 8, 150],
          ['barbell-overhead-press', 3, 8, 120],
          ['dumbbell-incline-bench-press', 3, 10, 90],
          ['dumbbell-lateral-raise', 3, 15, 60],
          ['cable-rope-pushdown', 3, 12, 60],
        ],
      },
      { title: 'Ноги', day: 4, rows: legs },
    ],
  },
  {
    id: 'split',
    title: 'Сплит по мышцам',
    about: 'Каждая группа мышц раз в неделю. Тем, кто уже занимается',
    workouts: [
      { title: 'Грудь и трицепс', day: 0, rows: chest },
      { title: 'Спина и бицепс', day: 2, rows: back },
      {
        title: 'Ноги и плечи',
        day: 4,
        rows: [
          ['barbell-squat', 4, 8, 150],
          ['barbell-romanian-deadlift', 3, 10, 120],
          ['machine-leg-extension', 3, 12, 60],
          ['dumbbell-seated-overhead-press', 3, 10, 90],
          ['dumbbell-lateral-raise', 3, 15, 60],
          ['standing-calf-raise-machine', 3, 15, 60],
        ],
      },
    ],
  },
  {
    id: 'home',
    title: 'Фулбоди дома',
    about: 'Нужны гантели, коврик и стул',
    workouts: [
      {
        title: 'Дома: присед',
        day: 0,
        rows: [
          ['dumbbell-goblet-squat', 3, 12, 90],
          ['floor-press', 3, 12, 90],
          ['dumbbell-row-bilateral', 3, 12, 75],
          ['dumbbell-lateral-raise', 3, 12, 60],
          ['front-plank-on-elbows', 3, 30, 60],
        ],
      },
      {
        title: 'Дома: тяга',
        day: 2,
        rows: [
          ['dumbbell-stiff-leg-deadlift', 3, 12, 90],
          ['push-up', 3, 10, 90],
          ['dumbbell-row-bilateral', 3, 12, 75],
          ['dumbbell-curl', 3, 12, 60],
          ['crunches', 3, 15, 60],
        ],
      },
      {
        title: 'Дома: выпады',
        day: 4,
        rows: [
          ['dumbbell-reverse-lunge', 3, 10, 90],
          ['standing-dumbbell-overhead-press', 3, 10, 90],
          ['dumbbell-rear-delt-fly', 3, 12, 60],
          ['dumbbell-seated-overhead-tricep-extension', 3, 12, 60],
          ['dead-bug', 3, 10, 60],
        ],
      },
    ],
  },
]

/** Ready days for the "add workout" sheet. */
export const readyDays: { title: string; rows: Row[] }[] = [
  { title: 'Ноги', rows: legs },
  { title: 'Спина и бицепс', rows: back },
  { title: 'Грудь и трицепс', rows: chest },
  {
    title: 'Плечи',
    rows: [
      ['dumbbell-seated-overhead-press', 4, 10, 90],
      ['dumbbell-lateral-raise', 4, 12, 60],
      ['cable-rope-face-pulls', 3, 15, 60],
      ['dumbbell-rear-delt-fly', 3, 12, 60],
      ['dumbbell-shrug', 3, 12, 60],
    ],
  },
  { title: 'Фулбоди', rows: fullBody },
]
