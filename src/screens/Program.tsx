import { useState } from 'react'
import { saveProgram } from '../actions'
import { dayFull, dayShort } from '../core/dates'
import { exercisesText, setsText, workoutsText } from '../core/format'
import { inWeekOrder, minutes, newId, setsIn } from '../core/program'
import { useProgram } from '../core/store'
import { readyDays, toItems } from '../data/programs'
import { go } from '../router'
import { Sheet } from '../ui/Sheet'
import { Tabs } from '../ui/Tabs'
import { Tile } from '../ui/Tile'

export function Program() {
  const program = useProgram()
  const [adding, setAdding] = useState(false)
  const days = program.reduce((sum, w) => sum + w.days.length, 0)
  const add = (title: string, rows: Parameters<typeof toItems>[0]) => {
    const id = newId()
    saveProgram([...program, { id, title, days: [], items: toItems(rows) }])
    go(`/program/${id}`)
  }
  return (
    <div className="scr">
      <main>
        <div className="head">
          <h1>Программа</h1>
        </div>
        <p className="sub">{program.length ? `${workoutsText(days)} в неделю` : 'Тренировок нет. Добавьте первую.'}</p>
        {inWeekOrder(program).map((w) => (
          <button key={w.id} className="card tr" onClick={() => go(`/program/${w.id}`)}>
            <div className="hd">
              <h2>{w.title}</h2>
              <span>{w.days.length === 1 ? dayFull[w.days[0]] : w.days.map((d) => dayShort[d]).join(', ') || 'День не выбран'}</span>
            </div>
            {w.items.length > 0 && (
              <div className="thumbs">
                {w.items.slice(0, 5).map((item, i) => (
                  <Tile key={i} ex={item.ex} />
                ))}
              </div>
            )}
            <p>{w.items.length ? `${exercisesText(w.items.length)}, ${setsText(setsIn(w.items))}, ~${minutes(w.items)} мин` : 'Нет упражнений'}</p>
          </button>
        ))}
        <button className="btn gr gap" onClick={() => setAdding(true)}>
          Добавить тренировку
        </button>
        <button className="btn gr gap" onClick={() => go('/start')}>
          Выбрать готовую программу
        </button>
      </main>
      <Tabs current="/program" />
      {adding && (
        <Sheet label="Добавить тренировку" onClose={() => setAdding(false)}>
          <h2>Добавить тренировку</h2>
          <p>Выберите готовую или соберите свою</p>
          <div className="exs">
            {readyDays.map(({ title, rows }) => (
              <button key={title} onClick={() => add(title, rows)}>
                <Tile ex={rows[0][0]} />
                <div>
                  <h3>{title}</h3>
                  <small>{exercisesText(rows.length)}</small>
                </div>
              </button>
            ))}
          </div>
          <div className="stick">
            <button className="btn gr" onClick={() => add('Новая тренировка', [])}>
              Собрать свою
            </button>
            <button className="txt shut" onClick={() => setAdding(false)}>
              Закрыть
            </button>
          </div>
        </Sheet>
      )}
    </div>
  )
}
