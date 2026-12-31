import { describe, expect, it } from 'vitest'
import { barFor, exercise, exercises, gears, groups, muscleName, muscles, poster, sexFor, similar, weightsFor } from '../data'
import { inGroup, search, trains } from '../data/search'
import { programs, readyDays, toItems } from '../data/programs'
import { startOfWeek, weekRange } from './dates'
import { clock, load, setsText, spent } from './format'
import { load as fetchAll, merge, reconcile, save, type Cloud, type Kind } from './cloud'
import { bestValue, changeRecord, latestWins, muscleWork, trend, volume, weeks, wins } from './history'
import { fromPreset, inWeekOrder, minutes, moveItem, toggleDay, workoutOn } from './program'
import { loading, warmUp } from './plates'
import * as S from './session'
import type { History, Workout, WorkoutRecord } from './types'

const T = new Date(2026, 11, 30, 18).getTime()
const day = 864e5
const workout: Workout = {
  id: 'w',
  title: 'Проба',
  days: [2],
  items: [
    { ex: 'barbell-bench-press', sets: 2, reps: 8, rest: 90 },
    { ex: 'push-up', sets: 1, reps: 12, rest: 60 },
  ],
}
const past: History = [{ id: T - 7 * day, title: 'Проба', seconds: 60, done: [{ ex: 'barbell-bench-press', sets: [[60, 8], [62.5, 6]] }] }]

describe('data', () => {
  it('ready programs use only known exercises that have a guide', () => {
    const rows = [...programs.flatMap((p) => p.workouts), ...readyDays].flatMap((w) => w.rows)
    for (const [ex, sets, reps, rest] of rows) {
      expect(exercise(ex).cues.length, ex).toBeGreaterThan(1)
      expect(exercise(ex).setup.length, ex).toBeGreaterThan(0)
      expect(sets > 0 && reps > 0 && rest >= 45, ex).toBe(true)
    }
  })
  it('a program uses each day once', () => {
    for (const p of programs) expect(new Set(p.workouts.map((w) => w.day)).size).toBe(p.workouts.length)
  })
  it('the wheel has the usual gym weights', () => {
    expect(weightsFor(exercise('dumbbell-bench-press'), 10)).toEqual(expect.arrayContaining([7.5, 12.5, 22.5]))
    expect(weightsFor(exercise('barbell-squat'), 61.25)).toEqual(expect.arrayContaining([61.25, 62.5, 102.5]))
    expect(weightsFor(exercise('machine-leg-press'), 20)).toEqual(expect.arrayContaining([23, 25, 400]))
  })
  it('names do not repeat, similar exercises train the same muscle', () => {
    expect(new Set(exercises.map((e) => e.name)).size).toBe(exercises.length)
    for (const e of similar('barbell-squat')) expect(e.muscles[0].name).toBe('Quads')
    expect(similar('barbell-squat').length).toBeGreaterThan(5)
  })
})

describe('workout', () => {
  it('waits for a weight the first time and logs nothing without it', () => {
    const s = S.begin(workout, [], T)
    expect(s.kg).toBeNull()
    expect(S.logSet(s, [], T)).toBe(s)
  })
  it('starts from the last weight and the planned reps, then repeats the set before', () => {
    let s = S.begin(workout, past, T)
    expect([s.kg, s.reps]).toEqual([60, 8])
    s = S.logSet({ ...s, kg: 65, reps: 7 }, past, T)
    expect([s.kg, s.reps]).toEqual([65, 7])
    const harder = { ...workout, items: [{ ...workout.items[0], reps: 12 }] }
    expect(S.begin(harder, past, T).reps).toBe(12)
  })
  it('advises the weight for today', () => {
    const items = [{ ex: 'barbell-bench-press', sets: 3, reps: 8, rest: 90 }]
    const after = (sets: [number, number][], ago = 3, ex = 'barbell-bench-press') => {
      const history: History = [{ id: T - ago * day, title: '', seconds: 60, done: [{ ex, sets }] }]
      return S.advise(S.begin({ ...workout, items: [{ ...items[0], ex }] }, history, T), history, T)
    }
    expect(after([[80, 8], [80, 9], [80, 8]])).toEqual({ kind: 'more', kg: 82.5 })
    expect(after([[80, 8], [80, 7], [80, 6]])).toEqual({ kind: 'same', kg: 80, reps: 8 })
    // From 8 to 9 kg is an eighth more: first two extra reps.
    expect(after([[8, 8], [8, 8], [8, 8]], 3, 'dumbbell-hammer-curl')).toEqual({ kind: 'reps', kg: 8, reps: 10 })
    expect(after([[8, 10], [8, 10], [8, 10]], 3, 'dumbbell-hammer-curl')).toEqual({ kind: 'more', kg: 9 })
    // No advice: too few sets, a ladder of weights, a long break, no weight, no history.
    expect(after([[80, 8], [80, 8]])).toBeNull()
    expect(after([[60, 8], [70, 8], [80, 8]])).toBeNull()
    expect(after([[80, 8], [80, 8], [80, 8]], 30)).toBeNull()
    expect(after([[0, 12], [0, 12], [0, 12]], 3, 'push-up')).toBeNull()
    expect(S.advise(S.begin({ ...workout, items }, [], T), [], T)).toBeNull()
    // Only before the first set.
    const history: History = [{ id: T - day, title: '', seconds: 60, done: [{ ex: items[0].ex, sets: [[80, 8], [80, 8], [80, 8]] }] }]
    expect(S.advise(S.logSet(S.begin({ ...workout, items }, history, T), history, T), history, T)).toBeNull()
  })

  it('follows the weights of the previous workout step by step, weight and reps together', () => {
    const steps: History = [{ id: T - day, title: '', seconds: 1, done: [{ ex: 'barbell-bench-press', sets: [[50, 10], [60, 8], [70, 5]] }] }]
    const s = S.begin({ ...workout, items: [{ ...workout.items[0], sets: 3 }] }, steps, T)
    expect(S.logSet(s, steps, T)).toMatchObject({ kg: 60, reps: 8 })
    expect(S.logSet({ ...s, kg: 55 }, steps, T)).toMatchObject({ kg: 55, reps: 8 })
  })
  it('the clock waits for the start button, and so does every new exercise', () => {
    let s = S.begin(workout, past, T)
    expect([S.isNew(s), S.isBegun(s), S.elapsed(s, T + 60_000)]).toEqual([true, false, 0])
    expect(S.beginExercise({ ...s, kg: null }, T)).toEqual({ ...s, kg: null })
    s = S.beginExercise(s, T + 60_000)
    expect([S.isNew(s), S.isBegun(s), S.elapsed(s, T + 90_000)]).toEqual([false, true, 30_000])
    expect(S.isBegun(S.goTo(s, 1, past))).toBe(false)
  })
  it('starts the rest, then moves on to the next exercise', () => {
    let s = S.begin(workout, past, T)
    s = S.logSet(s, past, T)
    expect(S.restLeft(s, T + 30_000)).toBe(60_000)
    s = S.logSet(S.endRest(s, past), past, T)
    expect([s.at, S.isFull(s)]).toEqual([0, true])
    s = S.endRest(s, past)
    expect([s.at, s.kg, s.reps]).toEqual([1, 0, 12])
    s = S.logSet(s, past, T)
    expect([s.restEnd, S.nextOpen(s)]).toEqual([0, -1])
  })
  it('pause stops both the clock and the rest', () => {
    let s = S.logSet(S.begin(workout, past, T), past, T + 1000)
    s = S.togglePause(s, T + 11_000)
    expect([S.elapsed(s, T + day), S.restLeft(s, T + day)]).toEqual([10_000, 80_000])
    s = S.togglePause(s, T + 111_000)
    expect([S.elapsed(s, T + 112_000), S.restLeft(s, T + 112_000)]).toEqual([11_000, 79_000])
  })
  it('extends the rest together with its bar', () => {
    const s = S.addRest(S.logSet(S.begin(workout, past, T), past, T), 15_000, T)
    expect([S.restLeft(s, T), s.restFor]).toEqual([105_000, 105_000])
  })
  it('edits and removes sets', () => {
    let s = S.logSet(S.begin(workout, past, T), past, T)
    s = S.editSet(s, 0, 0, [70, 5], past)
    expect([s.log[0], s.kg]).toEqual([[[70, 5]], 70])
    s = S.removeSet(s, 0, 0, past)
    expect([s.log[0], s.kg, s.restEnd]).toEqual([[], 60, 0])
  })
  it('removing an old set leaves the rest and the current exercise alone', () => {
    let s = S.logSet(S.begin(workout, past, T), past, T)
    s = S.logSet(S.endRest(s, past), past, T)
    const { restEnd } = s
    s = S.removeSet(s, 0, 0, past)
    expect([s.at, s.restEnd, s.log[0]]).toEqual([0, restEnd, [[62.5, 6]]])
    expect(S.putBack(s, 0, 0, [60, 8], past).log[0]).toEqual([[60, 8], [62.5, 6]])
  })
  it('a weight picked during the rest stays after it', () => {
    const s = S.logSet(S.begin(workout, past, T), past, T)
    expect(S.endRest({ ...s, kg: 72.5, reps: 4 }, past)).toMatchObject({ kg: 72.5, reps: 4, restEnd: 0 })
  })
  it('a correction does not touch what was picked for the next set', () => {
    const longer = { ...workout, items: [{ ...workout.items[0], sets: 4 }] }
    const s = S.logSet(S.logSet(S.begin(longer, past, T), past, T), past, T)
    const picked = { ...s, kg: 70, reps: 3 }
    expect(S.removeSet(picked, 0, 0, past)).toMatchObject({ kg: 70, reps: 3 })
    expect(S.editSet(picked, 0, 1, [65, 8], past)).toMatchObject({ kg: 70, reps: 3 })
    expect(S.putBack(picked, 0, 0, [60, 8], past)).toMatchObject({ kg: 70, reps: 3 })
    expect(S.goTo(picked, 0, past)).toBe(picked)
  })
  it('allows an extra set and an extra exercise', () => {
    let s = S.logSet({ ...S.begin(workout, past, T), at: 1, kg: 0, reps: 12 }, past, T)
    s = S.moreSets(s, 1, past)
    expect([S.isFull(s), s.items[1].sets, workout.items[1].sets]).toEqual([false, 2, 1])
    s = S.addItem(s, { ex: 'crunches', sets: 3, reps: 15, rest: 60 })
    expect([s.items.length, s.log.length, s.log[2]]).toEqual([3, 3, []])
  })
  it('switching exercises does not break the rest', () => {
    const s = S.logSet(S.begin(workout, past, T), past, T)
    expect(S.goTo(s, 1, past)).toMatchObject({ at: 1, restEnd: s.restEnd })
  })
  it('plank: preparation, pause, early stop and logging', () => {
    const plank: Workout = { ...workout, items: [{ ex: 'front-plank-on-elbows', sets: 2, reps: 30, rest: 60 }, workout.items[1]] }
    let s = S.startHold(S.begin(plank, [], T), T)
    expect(S.holdLeft(s, T + 5000)).toBe(30_000)
    expect(S.stopHold(s, T + 3000)).toMatchObject({ hold: undefined, reps: 30 })
    expect(S.stopHold(s, T + 28_400)).toMatchObject({ hold: undefined, reps: 23 })
    // The next try is for the planned time, not for the seconds that were held.
    const again = S.startHold(S.stopHold(s, T + 9000), T)
    expect([S.holdLeft(again, T + 5000), again.goal]).toEqual([30_000, undefined])
    s = S.togglePause(S.togglePause(s, T + 10_000), T + 70_000)
    expect(S.holdLeft(s, T + 70_000)).toBe(25_000)
    s = S.logSet(s, [], s.hold!.end)
    expect([s.log[0], s.hold, S.restLeft(s, T + 95_000)]).toEqual([[[0, 30]], undefined, 60_000])
    expect(S.goTo(S.startHold(s, T), 1, []).hold).toBeUndefined()
  })
  it('a forgotten workout ends at its last set', () => {
    const s = S.logSet(S.beginExercise(S.begin(workout, past, T), T), past, T + 600_000)
    expect(S.toRecord(s, T + day)).toMatchObject({ id: T + 600_000, seconds: 600 })
    expect([S.isForgotten(s, T + 3600_000), S.isForgotten(s, T + day)]).toEqual([false, true])
    const on = S.carryOn(s, T + day)
    expect([S.isForgotten(on, T + day), S.elapsed(on, T + day), on.restEnd]).toEqual([false, 600_000, 0])
  })
  it('takes out an untouched exercise', () => {
    const three = { ...workout, items: [...workout.items, { ex: 'crunches', sets: 3, reps: 15, rest: 60 }] }
    let s = S.beginExercise(S.goTo(S.begin(three, past, T), 1, past), T)
    s = S.removeItem(s, 0, past)
    expect([s.items.length, s.log.length, s.at, s.begun]).toEqual([2, 2, 0, 0])
    s = S.removeItem(S.logSet(s, past, T), 1, past)
    expect([s.items.length, s.at, s.restEnd]).toEqual([1, 0, 0])
    expect(S.removeItem(s, 0, past)).toBe(s)
  })
  it('swaps only an untouched exercise and changes reps to seconds', () => {
    let s = S.begin(workout, past, T)
    s = S.swap(s, 1, 'front-plank-on-elbows', past)
    expect(s.items[1]).toMatchObject({ ex: 'front-plank-on-elbows', reps: 30 })
    s = S.logSet(s, past, T)
    expect(S.swap(s, 0, 'push-up', past)).toBe(s)
  })
  it('sees a record once and does not count the first time as a record', () => {
    let s = { ...S.begin(workout, past, T), kg: 65 }
    expect([S.isRecord(s, past), S.isRecord(s, [])]).toEqual([true, false])
    s = { ...S.logSet(s, past, T), kg: 65 }
    expect(S.isRecord(s, past)).toBe(false)
  })
  it('only exercises that were done get into the record', () => {
    const s = S.logSet(S.beginExercise(S.begin(workout, past, T), T), past, T)
    const record = S.toRecord(s, T + 90_400)
    expect(record).toEqual({ id: T + 90_400, title: 'Проба', seconds: 90, done: [{ ex: 'barbell-bench-press', sets: [[60, 8]] }] })
  })
})

describe('history', () => {
  const record: WorkoutRecord = { id: T, title: 'Проба', seconds: 1, done: [{ ex: 'barbell-bench-press', sets: [[65, 5]] }, { ex: 'dumbbell-curl', sets: [[10, 10]] }] }
  it('a record is compared only with what came before it', () => {
    const history = [...past, record, { ...record, id: T + day, done: [{ ex: 'barbell-bench-press', sets: [[80, 1]] }] } as WorkoutRecord]
    expect(wins(history, record)).toEqual([{ ex: 'barbell-bench-press', was: 62.5, now: 65 }])
    expect(bestValue(history, 'barbell-bench-press')).toBe(80)
  })
  it('keeps the latest record of each exercise, the newest first', () => {
    const on = (id: number, ...done: [string, number][]) => ({ id, title: '', seconds: 60, done: done.map(([ex, kg]) => ({ ex, sets: [[kg, 5]] as [number, number][] })) })
    const list = [on(1, ['barbell-squat', 60], ['lat-pulldown', 40]), on(2, ['barbell-squat', 70]), on(3, ['barbell-squat', 65], ['lat-pulldown', 45]), on(4, ['barbell-squat', 70], ['barbell-curl', 30])]
    expect(latestWins(list)).toEqual([{ ex: 'lat-pulldown', was: 40, now: 45, time: 3 }, { ex: 'barbell-squat', was: 60, now: 70, time: 2 }])
  })
  it('edits a set in a record and drops an empty exercise', () => {
    expect(changeRecord(record, 1, 0, [12.5, 8]).done[1].sets).toEqual([[12.5, 8]])
    expect(changeRecord(record, 0, 1, [65, 4]).done[0].sets).toEqual([[65, 5], [65, 4]])
    expect(changeRecord(record, 1, 0).done.map((d) => d.ex)).toEqual(['barbell-bench-press'])
  })
  it('counts dumbbell weight for both hands', () => expect(volume(record)).toBe(325 + 200))
  it('groups by week', () => {
    const list = weeks([...past, record], T)
    expect(list.map((w) => w.kg)).toEqual([0, 0, 0, 0, 0, 0, 480 + 375, 525])
    expect(weekRange(list[7].start)).toMatch(/28 дек.* – 3 янв/)
  })
  it('shows the gain over two months', () => {
    const old = { ...record, id: T - 90 * day, done: [{ ex: 'barbell-bench-press', sets: [[40, 5]] }] } as WorkoutRecord
    expect(trend([old, ...past, record], 'barbell-bench-press', T).gain).toBe(2.5)
    expect(trend([old], 'barbell-bench-press', T).points).toHaveLength(1)
    // One workout after a long break is compared with those before it.
    expect(trend([old, record], 'barbell-bench-press', T).gain).toBe(25)
  })
})

describe('program', () => {
  it('a new workout takes the day from the old one', () => {
    let p = fromPreset(programs[0])
    p = toggleDay(p, p[0].id, 2)
    expect(workoutOn(p, 2)?.id).toBe(p[0].id)
    expect(p[1].days).toEqual([])
    expect(inWeekOrder(p).at(-1)?.id).toBe(p[1].id)
    expect(toggleDay(p, p[0].id, 2)[0].days).toEqual([0])
  })
  it('reorders exercises and stays within bounds', () => {
    const w = { ...workout, items: toItems([['a', 1, 1, 1], ['b', 1, 1, 1], ['c', 1, 1, 1]]) }
    expect(moveItem(w, 0, 2).items.map((i) => i.ex)).toEqual(['b', 'c', 'a'])
    expect(moveItem(w, 0, -1)).toBe(w)
  })
})

it('estimates a run by its own time', () => expect(minutes([{ ex: 'treadmill-run', sets: 1, reps: 1800, rest: 90 }])).toBe(30))

it('counts the work of each muscle during one week', () => {
  const sets = (n: number): [number, number][] => Array.from({ length: n }, () => [60, 8])
  const week = startOfWeek(T)
  const history: History = [
    { id: week.getTime() - 1, title: '', seconds: 60, done: [{ ex: 'barbell-bench-press', sets: sets(5) }] },
    { id: week.getTime(), title: '', seconds: 60, done: [{ ex: 'barbell-bench-press', sets: sets(3) }, { ex: 'treadmill-run', sets: [[0, 1800]] }] },
    { id: T, title: '', seconds: 60, done: [{ ex: 'barbell-bench-press', sets: sets(1) }] },
  ]
  const work = muscleWork(history, week)
  expect(work.Chest).toEqual({ main: 4, help: 0, load: 4 })
  expect(work.Triceps.main).toBe(0)
  expect(work.Triceps.help).toBe(4)
  expect(work.Triceps.load).toBeCloseTo(2.4)
  // Running is not a set for the legs, but they did work.
  expect(Object.values(work).reduce((sum, w) => sum + w.main, 0)).toBe(4)
  expect(work[exercise('treadmill-run').muscles[0].name].help).toBe(1)
  expect(work.Lats).toBeUndefined()
})

it('writes numbers the Russian way', () => {
  expect([spent(59), spent(3900)]).toEqual(['0 мин', '1 ч 05 мин'])
  expect([1, 2, 5, 11, 21, 112].map(setsText)).toEqual(['1 подход', '2 подхода', '5 подходов', '11 подходов', '21 подход', '112 подходов'])
  expect([clock(65), clock(3725), load(640), load(7940)]).toEqual(['1:05', '1:02:05', '640 кг', '7,9 т'])
})

describe('exercise search', () => {
  it('finds by name, muscle, equipment and without the letter "ё"', () => {
    expect(search('присед ящ')[0].id).toBe('barbell-box-squats')
    expect(search('берпи')[0].id).toBe('burpee')
    expect(search('бицепс петли').every((e) => e.gear === 'Suspension')).toBe(true)
    expect(search('pistol squat')[0].id).toBe('pistol-squat')
    expect(search('ъъъ')).toEqual([])
  })
  it('every exercise belongs to exactly one group and everything has a Russian label', () => {
    for (const e of exercises) {
      expect(groups.filter((g) => inGroup(e, g.title)), e.name).toHaveLength(1)
      expect(gears).toContain(e.gear)
      for (const m of e.muscles) expect(muscleName(m.name)).toMatch(/[а-я]/)
    }
  })
  it('the muscle map has every muscle, and a tap on any of them finds exercises', () => {
    // scripts/body.mjs marks them in this order.
    expect(muscles).toEqual([...new Set(exercises.flatMap((e) => e.muscles.map((m) => m.name)))].sort())
    expect(groups.flatMap((g) => g.muscles).sort()).toEqual(muscles)
    for (const name of muscles) expect(exercises.filter((e) => trains(e, name)).length, name).toBeGreaterThan(0)
  })

  it('running is not offered instead of squats', () => {
    expect(similar('barbell-squat').map((e) => e.id)).not.toContain('treadmill-run')
    expect(similar('treadmill-run').length).toBeGreaterThan(0)
  })
})

describe('cloud copy', () => {
  const memory = () => {
    const data = new Map<string, string>()
    const cloud: Cloud = {
      keys: async () => [...data.keys()],
      get: async (keys) => Object.fromEntries(keys.map((key) => [key, data.get(key) ?? ''])),
      set: async (key, value) => {
        if (value.length > 4096 || !/^[\w-]{1,128}$/.test(key)) throw new Error('Telegram would refuse')
        data.set(key, value)
      },
      remove: async (keys) => keys.forEach((key) => data.delete(key)),
    }
    return { data, cloud }
  }
  it('merges by who changed what', () => {
    const base = { program: 'p', h_1: 'a', h_2: 'b', h_3: 'c' }
    // The phone deleted 1 and added 4, the cloud deleted 2 and edited 3.
    expect(merge(base, { program: 'p', h_2: 'b', h_3: 'c', h_4: 'd' }, { program: 'new', h_1: 'a', h_3: 'C' })).toEqual({ program: 'new', h_3: 'C', h_4: 'd' })
  })
  it('keeps the cloud when the phone is empty', () => {
    expect(merge({}, {}, { program: 'p', h_1: 'a' })).toEqual({ program: 'p', h_1: 'a' })
    expect(merge({ program: 'p' }, {}, { program: 'p' })).toEqual({ program: 'p' })
  })
  it('the phone wins when both changed', () => {
    expect(merge({ program: 'a' }, { program: 'b' }, { program: 'c' })).toEqual({ program: 'b' })
  })
  it('the saved program wins on a new phone', () => {
    expect(merge({}, { program: 'preset', h_2: 'b' }, { program: 'saved', h_1: 'a' })).toEqual({ program: 'saved', h_1: 'a', h_2: 'b' })
  })
  it('joins favourites from two devices', () => {
    const likes = (...ids: string[]) => ({ likes: JSON.stringify(ids) })
    // The phone removed a and added c, the other device added d.
    expect(merge(likes('a', 'b'), likes('c', 'b'), likes('d', 'a', 'b'))).toEqual(likes('c', 'b', 'd'))
    expect(merge({}, likes('a'), likes('b'))).toEqual(likes('a', 'b'))
    expect(merge({}, {}, likes('b'))).toEqual(likes('b'))
    expect(merge(likes('a'), likes(), likes('a'))).toEqual(likes())
  })
  it('writes a broken entry again and leaves a newer one alone', () => {
    const kind = (_: string, value: string): Kind => (value === 'half' ? 'broken' : value === 'v2' ? 'foreign' : 'good')
    const mine = { program: 'p', h_1: 'a' }
    const { merged, before } = reconcile(mine, mine, { program: 'half', h_1: 'v2', h_9: 'v2' }, kind)
    expect([merged, before]).toEqual([mine, { program: 'half', h_1: 'a' }])
  })
  it('splits long values and cleans up after them', async () => {
    const { data, cloud } = memory()
    const long = { program: 'я💪'.repeat(3000), h_1: 'x' }
    await save(cloud, {}, long)
    expect(await fetchAll(cloud)).toEqual(long)
    data.delete('program-1')
    expect(await fetchAll(cloud)).toEqual({ program: '', h_1: 'x' })
    await save(cloud, {}, long)
    await save(cloud, long, { program: 'short' })
    expect([...data]).toEqual([['program', '1~short']])
  })
})

describe('bar and plates', () => {
  it('splits the weight between the sides', () => {
    expect(loading(80, 20)).toEqual({ side: [20, 10], rest: 0 })
    expect(loading(62.5, 20)).toEqual({ side: [20, 1.25], rest: 0 })
    expect(loading(140, 20)).toEqual({ side: [20, 20, 20], rest: 0 })
    expect(loading(20, 20)).toEqual({ side: [], rest: 0 })
    expect(loading(61, 20)).toEqual({ side: [20], rest: 1 })
    expect(loading(15, 20)).toEqual({ side: [], rest: -5 })
  })
  it('leads up to the working weight', () => {
    expect(warmUp(80, 20)).toEqual([[20, 10], [40, 8], [60, 5]])
    expect(warmUp(100, 20)).toEqual([[20, 10], [50, 8], [75, 5], [90, 2]])
    expect(warmUp(30, 20)).toEqual([[20, 10], [22.5, 5]])
    expect(warmUp(25, 20)).toEqual([])
    for (let kg = 20; kg <= 300; kg += 2.5) {
      const kilos = warmUp(kg, 20).map(([weight]) => weight)
      expect(kilos).toEqual([...new Set(kilos)].sort((a, b) => a - b))
      for (const weight of kilos) expect(loading(weight, 20).rest).toBe(0)
    }
  })
  it('knows which exercises have a bar with two sides', () => {
    expect(['barbell-squat', 'ez-bar-preacher-curl', 'trap-bar-deadlift', 'landmine-press', 'lat-pulldown', 'overhead-hold-with-load'].map(barFor)).toEqual([20, 10, 25, null, null, null])
  })
})

it('falls back to the male figure where there is no female one', () => {
  expect(sexFor('windshield-wipers', 'female')).toBe('male')
  expect(poster('windshield-wipers', 'female')).toBe('./posters/windshield-wipers.webp')
  expect(poster('body', 'female')).toBe('./posters/female/body.webp')
  expect(sexFor('barbell-squat', 'female')).toBe('female')
})
