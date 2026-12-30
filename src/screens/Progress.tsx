import { useState } from 'react'
import { addDays, dayMonth, dayShort, monthName, sameDay, weekday, weekRange } from '../core/dates'
import { load, workoutsText } from '../core/format'
import { practised, recordsOn, trend, weeks, type Entry } from '../core/history'
import { useHistory } from '../core/store'
import type { History } from '../core/types'
import { exercise } from '../data'
import { go } from '../router'
import { Icon } from '../ui/Icon'
import { Load } from '../ui/Load'
import { Tabs } from '../ui/Tabs'
import { Tile } from '../ui/Tile'
import { mainText, unitText, valueText } from '../ui/words'

/** "+13.75 kg since 9 November". With the same weight shows the gain in reps. */
export function gainText(ex: string, gain: number, points: Entry[]) {
  if (points.length < 2) return 'Одна тренировка'
  const [first, last] = [points[0], points.at(-1)!]
  const since = `с ${dayMonth(first.time)}`
  const signed = (by: number, text: string) => `${by > 0 ? '+' : '−'}${text} ${since}`
  if (gain) return signed(gain, `${valueText(ex, Math.abs(gain))} ${unitText(ex)}`.trim())
  const reps = exercise(ex).unit === 'kg' ? last.best[1] - first.best[1] : 0
  return reps ? signed(reps, `${Math.abs(reps)} повт.`) : `Без изменений ${since}`
}

function Calendar({ history }: { history: History }) {
  const today = new Date()
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const current = month.getTime() === new Date(today.getFullYear(), today.getMonth(), 1).getTime()
  const days = Array.from({ length: new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate() }, (_, i) => addDays(month, i))
  const total = days.reduce((sum, day) => sum + recordsOn(history, day).length, 0)
  const shift = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1))
  return (
    <section className="card pan" style={{ marginTop: 18 }}>
      <div className="mon">
        <button onClick={() => shift(-1)} aria-label="Прошлый месяц">
          <Icon name="back" />
        </button>
        <div>
          <h2>{monthName(month)}</h2>
          <small>{workoutsText(total)}</small>
        </div>
        <button onClick={() => shift(1)} disabled={current} aria-label="Следующий месяц">
          <Icon name="next" />
        </button>
      </div>
      <div className="cal">
        {dayShort.map((name) => (
          <small key={name}>{name}</small>
        ))}
        {days.map((day, i) => {
          const records = recordsOn(history, day)
          const last = records.at(-1)
          return (
            <b key={i} className={`${last ? 'on' : ''} ${sameDay(day, today) ? 'now' : ''}`} style={i ? undefined : { gridColumn: weekday(day) + 1 }}>
              {last ? (
                <button onClick={() => go(`/record/${last.id}`)} aria-label={`${dayMonth(day)}: ${last.title}`}>
                  {day.getDate()}
                </button>
              ) : (
                day.getDate()
              )}
            </b>
          )
        })}
      </div>
    </section>
  )
}

function Lifted({ history }: { history: History }) {
  const list = weeks(history, Date.now())
  const [picked, setPicked] = useState(list.length - 1)
  const most = Math.max(...list.map((w) => w.kg))
  if (!most) return null
  const label = (i: number) => (i === list.length - 1 ? 'эта неделя' : weekRange(list[i].start))
  return (
    <section className="card pan">
      <div className="hd">
        <h2>
          Тоннаж <span className="n" style={{ color: 'inherit' }}>{load(list[picked].kg)}</span>
        </h2>
        <span>{label(picked)}</span>
      </div>
      <div className="bars" role="group" aria-label="Тоннаж по неделям">
        {list.map((week, i) => (
          <button key={i} aria-pressed={i === picked} aria-label={`${label(i)}: ${load(week.kg)}`} onClick={() => setPicked(i)}>
            <i style={{ height: `${(100 * week.kg) / most}%` }} />
          </button>
        ))}
      </div>
      <div className="ax">
        <span>{dayMonth(list[0].start)}</span>
        <span>сейчас</span>
      </div>
    </section>
  )
}

export function Progress() {
  const history = useHistory()
  return (
    <div className="scr">
      <main>
        <div className="head">
          <h1>Прогресс</h1>
        </div>
        {!history.length && (
          <section className="card empty">
            <h2>Записей нет</h2>
            <p>Запиши первую тренировку, и здесь появятся календарь, тоннаж и рабочие веса.</p>
          </section>
        )}
        {history.length > 0 && (
          <>
            <Calendar history={history} />
            <Load history={history} />
            <Lifted history={history} />
            <h2 className="sec">Последние результаты</h2>
            <ul className="list">
              {practised(history).map((ex) => {
                const { points, gain } = trend(history, ex, Date.now())
                return (
                  <li key={ex}>
                    <button onClick={() => go(`/progress/${ex}`)}>
                      <Tile ex={ex} />
                      <div className="tx">
                        <h3>{exercise(ex).name}</h3>
                        <small>{gainText(ex, gain, points)}</small>
                      </div>
                      <span className="n">
                        {mainText(ex, points.at(-1)!.best)}
                        <i> {unitText(ex)}</i>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </main>
      <Tabs current="/progress" />
    </div>
  )
}
