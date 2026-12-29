import { capital } from './format'

export const dayShort = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
export const dayFull = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье']

/** Days go by the calendar, not by 24 hours: otherwise a clock change shifts the dates. */
export const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
export const startOfDay = (time: number | Date) => addDays(new Date(time), 0)
export const weekday = (date: Date) => (date.getDay() + 6) % 7
export const startOfWeek = (time: number | Date) => addDays(new Date(time), -weekday(new Date(time)))
export const sameDay = (a: number | Date, b: number | Date) => startOfDay(a).getTime() === startOfDay(b).getTime()

const say = (options: Intl.DateTimeFormatOptions) => (time: number | Date) => new Date(time).toLocaleDateString('ru-RU', options)
/** The day and the month stay on one line. */
export const longDate = (time: number | Date) => capital(say({ weekday: 'long', day: 'numeric', month: 'long' })(time)).replace(/(\d) /, '$1\u00a0')
/** "Mon, 28 December": every weekday takes the same room, so the heading never wraps. */
export const shortDate = (time: number | Date) => `${dayShort[weekday(new Date(time))]}, ${dayMonth(time)}`
export const dayMonth = say({ day: 'numeric', month: 'long' })
export const dayMonthShort = say({ day: 'numeric', month: 'short' })
export const monthName = (time: number | Date) => capital(say({ month: 'long' })(time))

export function weekRange(start: Date) {
  const end = addDays(start, 6)
  return start.getMonth() === end.getMonth() ? `${start.getDate()}–${dayMonth(end)}` : `${dayMonthShort(start)} – ${dayMonthShort(end)}`
}
