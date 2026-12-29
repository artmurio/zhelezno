import { useState } from 'react'
import { saveProgram } from '../actions'
import { dayFull, dayShort } from '../core/dates'
import { clock } from '../core/format'
import { change, changeItem, fresh, moveItem, toggleDay, workoutOn } from '../core/program'
import { programStore, useProgram } from '../core/store'
import type { Item, Workout } from '../core/types'
import { exercise, isCardio, sameAmount } from '../data'
import { back, go } from '../router'
import { Icon } from '../ui/Icon'
import { Picker } from '../ui/Picker'
import { Confirm, Sheet } from '../ui/Sheet'
import { Tile } from '../ui/Tile'
import { toast } from '../ui/Toast'
import { planText } from '../ui/words'

type Open = { kind: 'item'; at: number } | { kind: 'swap'; at: number } | { kind: 'add' } | { kind: 'delete' } | null

export function Editor({ workout }: { workout: Workout }) {
  const program = useProgram()
  const [open, setOpen] = useState<Open>(null)
  const [title, setTitle] = useState(workout.title)
  const update = (edit: (workout: Workout) => Workout) => saveProgram(change(program, workout.id, edit))
  const close = () => setOpen(null)

  const pickDay = (day: number) => {
    const other = workoutOn(program, day)
    const ok = saveProgram(toggleDay(program, workout.id, day))
    if (ok && other && other.id !== workout.id) toast(`Тренировка «${other.title}» снята с этого дня`)
  }

  return (
    <div className="scr">
      <main style={{ paddingBottom: 32 }}>
        <button className="round back" onClick={() => back('/program')} aria-label="Назад к программе">
          <Icon name="back" />
        </button>
        <input
          className="ttl"
          value={title}
          maxLength={30}
          aria-label="Название тренировки"
          enterKeyHint="done"
          onChange={(e) => {
            setTitle(e.target.value)
            const name = e.target.value.trim()
            if (name) update((w) => ({ ...w, title: name }))
          }}
          onBlur={() => setTitle(workout.title)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
        <div className="days" role="group" aria-label="Дни недели">
          {dayShort.map((name, day) => (
            <button key={name} aria-pressed={workout.days.includes(day)} aria-label={dayFull[day]} onClick={() => pickDay(day)}>
              {name}
            </button>
          ))}
        </div>
        <ul className="list">
          {workout.items.map((item, at) => (
            <li key={at}>
              <button onClick={() => setOpen({ kind: 'item', at })}>
                <Tile ex={item.ex} />
                <div className="tx">
                  <h3>{exercise(item.ex).name}</h3>
                  <small>{planText(item)}</small>
                </div>
                <Icon name="next" className="chev" />
              </button>
            </li>
          ))}
        </ul>
        <button className="btn gr gap" onClick={() => setOpen({ kind: 'add' })}>
          Добавить упражнение
        </button>
        <button className="txt" onClick={() => setOpen({ kind: 'delete' })}>
          Удалить тренировку
        </button>
      </main>

      {open?.kind === 'item' && workout.items[open.at] && (
        <ItemSheet
          item={workout.items[open.at]}
          at={open.at}
          total={workout.items.length}
          onChange={(patch) => update((w) => changeItem(w, open.at, patch))}
          onMove={(by) => {
            update((w) => moveItem(w, open.at, open.at + by))
            setOpen({ kind: 'item', at: open.at + by })
          }}
          onSwap={() => setOpen({ kind: 'swap', at: open.at })}
          onRemove={() => {
            const { at } = open
            const item = workout.items[at]
            close()
            const ok = update((w) => ({ ...w, items: w.items.toSpliced(at, 1) }))
            if (ok) toast('Упражнение удалено', () => saveProgram(change(programStore.get() ?? [], workout.id, (w) => ({ ...w, items: w.items.toSpliced(at, 0, item) }))))
          }}
          onClose={close}
        />
      )}
      {(open?.kind === 'add' || open?.kind === 'swap') && (
        <Picker
          title={open.kind === 'add' ? 'Добавить упражнение' : 'Заменить упражнение'}
          like={open.kind === 'swap' ? workout.items[open.at].ex : undefined}
          suits={workout.items.map((i) => exercise(i.ex).muscles[0].name)}
          taken={workout.items.map((i) => i.ex)}
          onClose={close}
          onPick={(ex) => {
            if (open.kind === 'add') update((w) => ({ ...w, items: [...w.items, fresh(ex)] }))
            else {
              const old = workout.items[open.at]
              const same = sameAmount(exercise(old.ex), exercise(ex))
              update((w) => changeItem(w, open.at, same ? { ex } : { ex, reps: fresh(ex).reps }))
            }
            close()
          }}
        />
      )}
      {open?.kind === 'delete' && (
        <Confirm
          title="Удалить тренировку?"
          text={`«${workout.title}» исчезнет из программы. Записи тренировок останутся.`}
          yes="Удалить"
          no="Оставить"
          danger
          onClose={close}
          onYes={() => {
            back('/program')
            saveProgram(program.filter((w) => w.id !== workout.id))
          }}
        />
      )}
    </div>
  )
}

interface ItemProps {
  item: Item
  at: number
  total: number
  onChange: (patch: Partial<Item>) => void
  onMove: (by: number) => void
  onSwap: () => void
  onRemove: () => void
  onClose: () => void
}

function ItemSheet({ item, at, total, onChange, onMove, onSwap, onRemove, onClose }: ItemProps) {
  const e = exercise(item.ex)
  const timed = e.unit === 'sec'
  const step = timed ? e.step : 1
  const rows = [
    { key: 'sets', title: 'Подходы', step: 1, min: 1, max: 10, text: String(item.sets) },
    { key: 'reps', title: timed ? 'Время' : 'Повторы', step, min: step, max: isCardio(e) ? 10800 : timed ? 300 : 50, text: timed ? clock(item.reps) : String(item.reps) },
    { key: 'rest', title: 'Отдых', step: 15, min: 15, max: 600, text: clock(item.rest) },
  ] as const
  return (
    <Sheet label={exercise(item.ex).name} onClose={onClose}>
      <h2>{exercise(item.ex).name}</h2>
      <p style={{ paddingBottom: 0 }}>
        Упражнение {at + 1} из {total}
      </p>
      <div style={{ margin: '12px 0 6px' }}>
        {rows.map(({ key, title, step, min, max, text }) => (
          <div className="row2" key={key}>
            <h3>{title}</h3>
            <div className="pm">
              <button disabled={item[key] <= min} onClick={() => onChange({ [key]: Math.max(min, item[key] - step) })} aria-label={`${title}: меньше`}>
                <Icon name="minus" />
              </button>
              <span className="n">{text}</span>
              <button disabled={item[key] >= max} onClick={() => onChange({ [key]: Math.min(max, item[key] + step) })} aria-label={`${title}: больше`}>
                <Icon name="plus" />
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="two">
        <button className="btn gr" disabled={!at} onClick={() => onMove(-1)}>
          Выше
        </button>
        <button className="btn gr" disabled={at === total - 1} onClick={() => onMove(1)}>
          Ниже
        </button>
        <button className="btn gr" style={{ marginTop: 0 }} onClick={() => go(`/exercise/${item.ex}`)}>
          Техника
        </button>
        <button className="btn gr" style={{ marginTop: 0 }} onClick={onSwap}>
          Заменить
        </button>
      </div>
      <button className="btn" onClick={onClose}>
        Готово
      </button>
      <button className="txt" onClick={onRemove}>
        Удалить упражнение
      </button>
    </Sheet>
  )
}
