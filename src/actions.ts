import { changeRecord } from './core/history'
import * as S from './core/session'
import { historyStore, programStore, sessionStore } from './core/store'
import type { DoneSet, Item, Program, Session, Workout, WorkoutRecord } from './core/types'
import { go } from './router'
import { buzz } from './telegram'
import { hideToast, toast } from './ui/Toast'

const full = 'На телефоне кончилось место, запись не сохранилась'

/** Returns false and says so if the phone has no space left. */
export function saveProgram(program: Program) {
  const ok = programStore.set(program)
  if (!ok) toast('На телефоне кончилось место, программа не сохранилась')
  return ok
}

function keep(session: Session | null) {
  const ok = sessionStore.set(session)
  if (!ok) toast('На телефоне кончилось место, запись не сохранится')
  return ok
}

const update = (change: (session: Session) => Session) => {
  const session = sessionStore.get()
  return !!session && keep(change(session))
}

export function startWorkout(workout: Workout) {
  keep(S.begin(workout, historyStore.get(), Date.now()))
  go('/train')
}

export const beginExercise = () => update((s) => S.beginExercise(s, Date.now()))
export const carryOn = () => update((s) => S.carryOn(s, Date.now()))

export function logSet(now = Date.now()) {
  const session = sessionStore.get()
  if (!session) return
  const record = S.isRecord(session, historyStore.get())
  keep(S.logSet(session, historyStore.get(), now))
  buzz(record ? 'record' : 'set')
  if (record) toast('Новый рекорд')
}

export const startHold = () => update((s) => S.startHold(s, Date.now()))
export const stopHold = () => update((s) => S.stopHold(s, Date.now()))

/** Time is up: the set is logged by itself and the rest counts from that second. */
export function finishHold() {
  const end = sessionStore.get()?.hold?.end
  if (!end) return
  logSet(end)
  buzz('time')
}

export function finishRest() {
  update((s) => S.endRest(s, historyStore.get()))
  buzz('time')
  toast('Отдых закончен')
}

export const skipRest = () => update((s) => S.endRest(s, historyStore.get()))
export const addRest = () => update((s) => S.addRest(s, 30_000, Date.now()))
export const togglePause = () => update((s) => S.togglePause(s, Date.now()))
export const goTo = (at: number) => update((s) => S.goTo(s, at, historyStore.get()))
export const setNext = (at: number, kg: number | null, reps: number) => update((s) => ({ ...s, at, kg, reps }))
export const moreSets = (at: number) => update((s) => S.moreSets(s, at, historyStore.get()))
export const addItem = (item: Item) => update((s) => S.addItem(s, item))
export const editSet = (at: number, k: number, kg: number, reps: number) => update((s) => S.editSet(s, at, k, [kg, reps], historyStore.get()))
export const removeItem = (at: number) => update((s) => S.removeItem(s, at, historyStore.get()))
export const swap = (at: number, ex: string) => update((s) => S.swap(s, at, ex, historyStore.get()))

export function removeSet(at: number, k: number) {
  const set = sessionStore.get()?.log[at][k]
  if (!set) return
  update((s) => S.removeSet(s, at, k, historyStore.get()))
  toast('Подход удалён', () => update((s) => S.putBack(s, at, k, set, historyStore.get())))
}

export function drop() {
  go('/', { replace: true })
  keep(null)
}

export function finish() {
  const session = sessionStore.get()
  if (!session) return
  if (!S.doneSets(session)) return drop()
  const record = S.toRecord(session, Date.now())
  // The workout is removed only after the record is saved.
  const before = historyStore.get()
  if (!historyStore.set([...before, record])) {
    historyStore.set(before)
    return toast(full)
  }
  buzz('done')
  hideToast()
  go(`/record/${record.id}`, { replace: true })
  keep(null)
}

const setRecord = (record: WorkoutRecord) => {
  const ok = historyStore.set(historyStore.get().map((r) => (r.id === record.id ? record : r)))
  if (!ok) toast(full)
  return ok
}

/** Changes, adds or, without `set`, removes a set. */
export function editRecord(record: WorkoutRecord, at: number, k: number, set?: DoneSet) {
  if (setRecord(changeRecord(record, at, k, set)) && !set) toast('Подход удалён', () => setRecord(record))
}

export function removeRecord(id: number) {
  toast(historyStore.set(historyStore.get().filter((r) => r.id !== id)) ? 'Запись удалена' : 'На телефоне кончилось место, запись не удалилась')
}
