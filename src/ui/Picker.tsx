import { useState } from 'react'
import { useLikes } from '../core/store'
import { exercise, exercises, groups, isCardio, similar } from '../data'
import { inGroup, search } from '../data/search'
import { exercisesText } from '../core/format'
import { Gear } from './Gear'
import { Sheet } from './Sheet'
import { Tile } from './Tile'
import { aboutText } from './words'

interface Props {
  title: string
  /** Show exercises similar to this one first. */
  like?: string
  /** Main muscles of the workout: show exercises for them first. */
  suits?: string[]
  /** Exercises already chosen are not offered. */
  taken: string[]
  onPick: (ex: string) => void
  onClose: () => void
}

export function Picker({ title, like, suits = [], taken, onPick, onClose }: Props) {
  const [query, setQuery] = useState('')
  const first = like ? 'Похожие' : suits.length ? 'Подходящие' : 'Все'
  const [group, setGroup] = useState(first)
  const [gear, setGear] = useState('')
  const typed = !!query.trim()
  const likes = useLikes()
  const from = !typed && like && group === 'Похожие' ? similar(like) : exercises
  const found = search(query, from).filter(
    (e) =>
      !taken.includes(e.id) &&
      (!gear || e.gear === gear) &&
      (typed || (group === 'Подходящие' ? suits.includes(e.muscles[0].name) && !isCardio(e) : group === 'Избранное' ? likes.includes(e.id) : inGroup(e, group))),
  )
  return (
    <Sheet label={title} onClose={onClose}>
      <h2>{title}</h2>
      {like && <p>Вместо «{exercise(like).name}»</p>}
      <input className="search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Название или мышца" aria-label="Поиск упражнения" enterKeyHint="search" />
      {!typed && (
        <div className="chips" role="group" aria-label="Мышцы">
          {[...new Set([first, 'Все', ...(likes.length ? ['Избранное'] : [])]), ...groups.map((g) => g.title)].map((name) => (
            <button key={name} aria-pressed={name === group} onClick={() => setGroup(name)}>
              {name}
            </button>
          ))}
        </div>
      )}
      <Gear found={exercisesText(found.length)} value={gear} onChange={setGear} />
      <div className="exs many">
        {found.map((e) => (
          <button key={e.id} onClick={() => onPick(e.id)}>
            <Tile ex={e.id} />
            <div>
              <h3>{e.name}</h3>
              <small>{aboutText(e)}</small>
            </div>
          </button>
        ))}
        {!found.length && <p style={{ padding: '20px 4px' }}>Ничего не нашлось. Попробуй другое слово или инвентарь.</p>}
      </div>
      <div className="stick">
        <button className="btn gr" onClick={onClose}>
          Закрыть
        </button>
      </div>
    </Sheet>
  )
}
