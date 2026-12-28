import { addItem } from '../actions'
import { dayShort } from '../core/dates'
import { change, fresh, inWeekOrder, newId } from '../core/program'
import { programStore, useProgram, useSession } from '../core/store'
import type { Item } from '../core/types'
import { go } from '../router'
import { Sheet } from './Sheet'
import { toast } from './Toast'

/** Choosing a workout to add the exercise to. */
export function AddTo({ ex, onClose }: { ex: string; onClose: () => void }) {
  const program = useProgram()
  const session = useSession()
  const has = (items: Item[]) => items.some((i) => i.ex === ex)
  const row = (key: string, title: string, note: string, items: Item[], add: () => void) => (
    <button
      key={key}
      disabled={has(items)}
      onClick={() => {
        add()
        toast(`Добавлено: ${title}`)
        onClose()
      }}
    >
      <div>
        <h3>{title}</h3>
        <small>{has(items) ? 'Уже есть' : note}</small>
      </div>
    </button>
  )
  return (
    <Sheet label="Добавить в тренировку" onClose={onClose}>
      <h2>Добавить в тренировку</h2>
      <div className="exs into">
        {session && row('now', session.title, 'Идёт сейчас, программа не изменится', session.items, () => addItem(fresh(ex)))}
        {inWeekOrder(program).map((w) =>
          row(w.id, w.title, w.days.map((d) => dayShort[d]).join(', ') || 'День не выбран', w.items, () =>
            programStore.set(change(program, w.id, (w) => ({ ...w, items: [...w.items, fresh(ex)] }))),
          ),
        )}
      </div>
      <div className="stick">
        <button
          className="btn gr"
          onClick={() => {
            const id = newId()
            programStore.set([...program, { id, title: 'Новая тренировка', days: [], items: [fresh(ex)] }])
            go(`/program/${id}`)
          }}
        >
          Новая тренировка
        </button>
        <button className="txt shut" onClick={onClose}>
          Закрыть
        </button>
      </div>
    </Sheet>
  )
}
