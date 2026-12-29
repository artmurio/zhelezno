import { useEffect, useState } from 'react'
import { startWorkout } from '../actions'
import { addDays, dayFull, dayShort, longDate, sameDay, startOfDay, startOfWeek, weekday } from '../core/dates'
import { exercisesText, setsText } from '../core/format'
import { bestSet, lastSets, recordsOn } from '../core/history'
import { inWeekOrder, minutes, setsIn, workoutOn } from '../core/program'
import { useHistory, useProgram, useSession } from '../core/store'
import type { Workout } from '../core/types'
import { exercise } from '../data'
import { go } from '../router'
import { Icon } from '../ui/Icon'
import { Sheet } from '../ui/Sheet'
import { Tabs } from '../ui/Tabs'
import { Tile } from '../ui/Tile'
import { mainText, planText, unitText } from '../ui/words'

export function Today() {
  const program = useProgram()
  const history = useHistory()
  const running = useSession()
  const [today, setToday] = useState(() => startOfDay(Date.now()))
  const [picked, setPicked] = useState(today)
  useEffect(() => {
    // The app may stay open overnight.
    const wake = () => {
      const date = startOfDay(Date.now())
      if (sameDay(date, today)) return
      setToday(date)
      setPicked(date)
    }
    document.addEventListener('visibilitychange', wake)
    return () => document.removeEventListener('visibilitychange', wake)
  }, [today])
  const [choosing, setChoosing] = useState(false)
  const monday = startOfWeek(picked)
  const done = recordsOn(history, picked)
  const planned = workoutOn(program, weekday(picked))
  const ready = inWeekOrder(program).filter((w) => w.items.length)
  const now = sameDay(picked, today)
  const session = now ? running : null
  // A newcomer is offered the first workout even on a rest day.
  const workout = planned?.items.length ? planned : now && !history.length ? ready[0] : undefined
  return (
    <div className="scr">
      <main>
        <div className="top">
          <h1>{longDate(picked)}</h1>
          {!now && (
            <button className="pill" onClick={() => setPicked(today)}>
              Сегодня
            </button>
          )}
        </div>
        <nav className="week" aria-label="Неделя">
          <button className="turn" onClick={() => setPicked(addDays(picked, -7))} aria-label="Прошлая неделя">
            <Icon name="back" />
          </button>
          {dayShort.map((name, i) => {
            const date = addDays(monday, i)
            const trained = recordsOn(history, date).length > 0
            const plan = workoutOn(program, i)
            const state = trained ? ', тренировка записана' : plan?.items.length ? `, ${plan.title}` : ''
            return (
              <button
                key={name}
                className={`${trained ? 'done' : plan?.items.length ? 'plan' : ''} ${sameDay(date, today) ? 'now' : ''}`}
                aria-pressed={sameDay(date, picked)}
                aria-label={`${dayFull[i]}, ${date.getDate()}${state}`}
                onClick={() => setPicked(date)}
              >
                {name}
                <b>{trained ? <Icon name="check" /> : date.getDate()}</b>
              </button>
            )
          })}
          <button className="turn" onClick={() => setPicked(addDays(picked, 7))} aria-label="Следующая неделя">
            <Icon name="next" />
          </button>
        </nav>
        {session ? (
          <Card
            workout={{ id: session.workout, title: session.title, days: [], items: session.items }}
            note="Тренировка идёт"
            action={
              <button className="btn" onClick={() => go('/train')}>
                Продолжить тренировку
              </button>
            }
          />
        ) : done.length ? (
          <>
            {done.map((record) => (
              <section className="card wo" key={record.id} style={{ marginBottom: 12 }}>
                <div className="in">
                  <h2>{record.title}</h2>
                  <p>Тренировка записана</p>
                  <button className="btn gr" onClick={() => go(`/record/${record.id}`)}>
                    Открыть запись
                  </button>
                </div>
              </section>
            ))}
            {now && ready.length > 0 && (
              <button className="btn gr" onClick={() => setChoosing(true)}>
                Ещё одна тренировка
              </button>
            )}
          </>
        ) : workout ? (
          <Card
            workout={workout}
            onEdit={() => go(`/program/${workout.id}`)}
            action={
              !running && (
                <button className="btn" onClick={() => startWorkout(workout)}>
                  {now ? 'Начать тренировку' : 'Начать сегодня'}
                </button>
              )
            }
          />
        ) : (
          <section className="card wo">
            <div className="in">
              <h2>{ready.length ? 'День отдыха' : 'Программа пуста'}</h2>
              <p>{ready.length ? 'По программе тренировки нет.' : 'Добавьте тренировку, и она появится здесь.'}</p>
              {!running && (
                <button className="btn gr" onClick={() => (ready.length ? setChoosing(true) : go('/program', { replace: true }))}>
                  {ready.length ? 'Выбрать тренировку' : 'Открыть программу'}
                </button>
              )}
            </div>
          </section>
        )}
        {(session || (workout && !done.length)) && (
          <ul className="list" style={{ marginTop: 14 }}>
            {(session?.items ?? workout!.items).map((item, i) => {
              const best = bestSet(item.ex, lastSets(history, item.ex))
              return (
                <li key={i}>
                  <button onClick={() => go(`/exercise/${item.ex}`)}>
                    <Tile ex={item.ex} />
                    <div className="tx">
                      <h3>{exercise(item.ex).name}</h3>
                      <small>{planText(item)}</small>
                    </div>
                    {best && (
                      <span className="n">
                        {mainText(item.ex, best)}
                        <i> {unitText(item.ex)}</i>
                        <small>в прошлый раз</small>
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </main>
      <Tabs current="/" />
      {choosing && (
        <Sheet label="Выберите тренировку" onClose={() => setChoosing(false)}>
          <h2>Выберите тренировку</h2>
          <div className="exs">
            {ready.map((w) => (
              <button key={w.id} onClick={() => startWorkout(w)}>
                <Tile ex={w.items[0].ex} />
                <div>
                  <h3>{w.title}</h3>
                  <small>{exercisesText(w.items.length)}</small>
                </div>
              </button>
            ))}
          </div>
          <button className="btn gr" onClick={() => setChoosing(false)}>
            Закрыть
          </button>
        </Sheet>
      )}
    </div>
  )
}

const Card = ({ workout, note, onEdit, action }: { workout: Workout; note?: string; onEdit?: () => void; action: React.ReactNode }) => (
  <section className="card wo">
    <Tile ex={workout.items[0].ex} eager />
    {onEdit && (
      <button className="pill edit" onClick={onEdit}>
        Изменить
      </button>
    )}
    <div className="in">
      <h2>{workout.title}</h2>
      <p>{note ?? `${exercisesText(workout.items.length)}, ${setsText(setsIn(workout.items))}, ~${minutes(workout.items)} мин`}</p>
      {action}
    </div>
  </section>
)
