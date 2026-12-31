import { useState } from 'react'
import { editRecord, removeRecord } from '../actions'
import { longDate } from '../core/dates'
import { clock, kilos, plural } from '../core/format'
import { setCount, volume, wins } from '../core/history'
import { useHistory, useSex } from '../core/store'
import type { WorkoutRecord } from '../core/types'
import { exercise, poster } from '../data'
import { back } from '../router'
import { Icon } from '../ui/Icon'
import { Confirm } from '../ui/Sheet'
import { Tile } from '../ui/Tile'
import { Wheel } from '../ui/Wheel'
import { setLong, setShort, unitText, valueText } from '../ui/words'

/** The result right after a workout, and any older record. */
export function Record({ record }: { record: WorkoutRecord }) {
  const history = useHistory()
  const sex = useSex()
  const [removing, setRemoving] = useState(false)
  const [open, setOpen] = useState<{ at: number; k: number } | null>(null)
  const list = open && record.done[open.at]?.sets
  // One past the last is a new set: it starts from the numbers of the last one.
  const picked = open && list && (list[open.k] ?? list.at(-1))
  const [fresh] = useState(() => Date.now() - record.id < 60_000)
  const lifted = volume(record)
  const sets = setCount(record)
  return (
    <div className="scr">
      <main>
        <div className="head">
          <h1>{record.title}</h1>
          <p style={{ marginTop: 4 }}>{fresh ? 'Тренировка записана' : longDate(record.id)}</p>
        </div>
        {wins(history, record).map(({ ex, was, now }) => (
          <section className="card rec" key={ex}>
            <h2>Новый рекорд</h2>
            <p>{exercise(ex).name}</p>
            <div className="cmp">
              <div>
                <b className="n">{valueText(ex, was)}</b>было
              </div>
              <Icon name="arrow" />
              <div className="new">
                <b className="n">
                  {valueText(ex, now)}
                  <i> {unitText(ex)}</i>
                </b>
                стало
              </div>
            </div>
            <img src={poster(ex, sex)} alt="" />
          </section>
        ))}
        <div className="stats">
          <div>
            <b className="n">{clock(record.seconds)}</b>время
          </div>
          <div>
            <b className="n">{sets}</b>
            {plural(sets, 'подход', 'подхода', 'подходов')}
          </div>
          {lifted > 0 && (
            <div>
              <b className="n">
                {kilos(lifted)}
                <i> кг</i>
              </b>
              тоннаж
            </div>
          )}
        </div>
        <h2 className="sec">Подходы</h2>
        <p className="sub">Ошибка? Нажми на подход и исправь</p>
        <div className="exs">
          {record.done.map(({ ex, sets }, at) => (
            <div className="did" key={at}>
              <Tile ex={ex} />
              <div>
                <h3>{exercise(ex).name}</h3>
                <div className="log">
                  {sets.map((set, k) => (
                    <button key={k} className="n" onClick={() => setOpen({ at, k })} aria-label={`Подход ${k + 1}: ${setLong(ex, set)}, изменить`}>
                      {setShort(ex, set)}
                      <Icon name="edit" />
                    </button>
                  ))}
                  <button onClick={() => setOpen({ at, k: sets.length })} aria-label={`${exercise(ex).name}: добавить подход`}>
                    <Icon name="plus" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
        {!fresh && (
          <button className="txt" onClick={() => setRemoving(true)}>
            Удалить запись
          </button>
        )}
      </main>
      <div className="fade" />
      <div className="foot">
        <button className="btn" onClick={() => back('/')}>
          {fresh ? 'Готово' : 'Назад'}
        </button>
      </div>
      {open && picked && (
        <Wheel
          ex={record.done[open.at].ex}
          title={`Подход ${open.k + 1}`}
          kg={picked[0]}
          reps={picked[1]}
          onClose={() => setOpen(null)}
          onDone={(set) => {
            editRecord(record, open.at, open.k, set)
            setOpen(null)
          }}
          onDelete={
            open.k < list!.length
              ? () => {
                  setOpen(null)
                  // Without its last set nothing is left of the record.
                  if (sets === 1) setRemoving(true)
                  else editRecord(record, open.at, open.k)
                }
              : undefined
          }
        />
      )}
      {removing && (
        <Confirm
          title="Удалить запись?"
          text="Тренировка исчезнет из календаря и прогресса. Вернуть её не получится."
          yes="Удалить"
          no="Оставить"
          danger
          onClose={() => setRemoving(false)}
          onYes={() => {
            back('/')
            removeRecord(record.id)
          }}
        />
      )}
    </div>
  )
}
