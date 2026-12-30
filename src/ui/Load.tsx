import { useCallback, useState } from 'react'
import { addDays, startOfWeek, weekRange } from '../core/dates'
import { setsText } from '../core/format'
import { muscleWork } from '../core/history'
import type { History } from '../core/types'
import { groups, muscleName } from '../data'
import { Body } from './Body'
import { Icon } from './Icon'

/** So many sets a week give a muscle the full colour. */
const full = 10

/** Which muscles worked during a week and which had a rest. */
export function Load({ history }: { history: History }) {
  const current = startOfWeek(Date.now())
  const [start, setStart] = useState(current)
  const [muscle, setMuscle] = useState('')
  const work = muscleWork(history, start)
  const pick = useCallback((name: string) => setMuscle((was) => (was === name ? '' : name)), [])
  const levels = Object.fromEntries(Object.entries(work).map(([name, { load }]) => [name, Math.min(1, 0.25 + (0.75 * load) / full)]))
  const { main, help } = work[muscle] ?? { main: 0, help: 0 }
  const detail = [main && setsText(main), help && `${main ? 'ещё ' : ''}${setsText(help)} косвенно`].filter(Boolean).join(', ')
  return (
    <section className="card pan">
      <div className="mon">
        <button onClick={() => setStart(addDays(start, -7))} disabled={start.getTime() <= history[0].id} aria-label="Нагрузка: прошлая неделя">
          <Icon name="back" />
        </button>
        <div>
          <h2>Нагрузка на мышцы</h2>
          <small>{start.getTime() === current.getTime() ? 'Эта неделя' : weekRange(start)}</small>
        </div>
        <button onClick={() => setStart(addDays(start, 7))} disabled={start >= current} aria-label="Нагрузка: следующая неделя">
          <Icon name="next" />
        </button>
      </div>
      <div className="load">
        <div className="fig">
          <Body levels={levels} onMuscle={pick} />
        </div>
        <dl>
          {groups
            .filter((g) => g.muscles.length)
            .map((g) => {
              const sets = g.muscles.reduce((sum, name) => sum + (work[name]?.main ?? 0), 0)
              return (
                <div key={g.title}>
                  <dt>{g.title}</dt>
                  <dd className={sets ? 'n' : ''}>{sets ? setsText(sets) : g.muscles.some((name) => work[name]) ? 'косвенно' : 'отдых'}</dd>
                </div>
              )
            })}
        </dl>
      </div>
      <p className="what" role="status">
        {muscle ? `${muscleName(muscle)}: ${detail || 'подходов не было'}` : 'Чем ярче мышца, тем больше подходов. Нажми на неё, чтобы узнать сколько.'}
      </p>
    </section>
  )
}
