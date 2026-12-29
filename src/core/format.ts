export function plural(n: number, one: string, few: string, many: string) {
  const tens = n % 100
  const ones = n % 10
  if (tens > 10 && tens < 20) return many
  if (ones === 1) return one
  return ones > 1 && ones < 5 ? few : many
}

export const count = (n: number, one: string, few: string, many: string) => `${n} ${plural(n, one, few, many)}`
export const setsText = (n: number) => count(n, 'подход', 'подхода', 'подходов')
export const exercisesText = (n: number) => count(n, 'упражнение', 'упражнения', 'упражнений')
export const workoutsText = (n: number) => count(n, 'тренировка', 'тренировки', 'тренировок')

export const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds))
  const minutes = Math.floor(s / 60)
  const tail = String(s % 60).padStart(2, '0')
  if (minutes < 60) return `${minutes}:${tail}`
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}:${tail}`
}

/** Whole minutes: "12 min" or "1 h 05 min". */
export const spent = (seconds: number) => {
  const minutes = Math.floor(Math.max(0, seconds) / 60)
  return minutes < 60 ? `${minutes} мин` : `${Math.floor(minutes / 60)} ч ${String(minutes % 60).padStart(2, '0')} мин`
}

/** For totals: "40 min", then whole hours. */
export const hours = (seconds: number) => (seconds < 3600 ? spent(seconds) : `${kilos(seconds / 3600)} ч`)

/** "30 s", "1:30" or "10 min". */
export const timeText = (seconds: number) => (seconds < 60 ? `${seconds} с` : seconds % 60 ? clock(seconds) : `${seconds / 60} мин`)

export const round = (n: number) => Math.round(n * 100) / 100
export const num = (n: number) => String(round(n)).replace('.', ',')
export const kilos = (n: number) => Math.round(n).toLocaleString('ru-RU')

/** Below a tonne in kilograms: "640 kg", then "7.9 t". */
export const load = (kg: number) => (kg < 1000 ? `${kilos(kg)} кг` : `${num(Math.round(kg / 100) / 10)} т`)

export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
