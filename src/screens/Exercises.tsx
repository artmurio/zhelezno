import { useLayoutEffect, useRef, useState } from 'react'
import { exercisesText } from '../core/format'
import { exercises, groups } from '../data'
import { inGroup, search } from '../data/search'
import { go } from '../router'
import { Gear } from '../ui/Gear'
import { Tabs } from '../ui/Tabs'
import { Tile } from '../ui/Tile'
import { aboutText } from '../ui/words'

const all = 'Все'
const start = { query: '', group: all, gear: '' }
/** The filter and the scroll position last while the app is open, so returning from an exercise lands in the same place. */
const kept = { filter: start, scroll: 0 }

export function Exercises() {
  const [filter, setFilter] = useState(kept.filter)
  const list = useRef<HTMLElement>(null)
  const { query, group, gear } = filter
  const typed = !!query.trim()
  useLayoutEffect(() => {
    list.current!.scrollTop = kept.scroll
  }, [])
  const change = (patch: Partial<typeof start>) => {
    kept.filter = { ...filter, ...patch }
    setFilter(kept.filter)
    list.current!.scrollTop = 0
  }
  const found = search(
    query,
    // A typed query searches everywhere, as in the exercise picker.
    exercises.filter((e) => (typed || inGroup(e, group)) && (!gear || e.gear === gear)),
  )
  return (
    <div className="scr">
      <header className="find">
        <h1>Упражнения</h1>
        <input className="search" type="search" value={query} onChange={(e) => change({ query: e.target.value })} placeholder="Название, мышца или инвентарь" aria-label="Поиск упражнения" enterKeyHint="search" autoCorrect="off" />
        {!typed && (
          <div className="chips" role="group" aria-label="Мышцы">
            {[all, ...groups.map((g) => g.title)].map((name) => (
              <button key={name} aria-pressed={name === group} onClick={() => change({ group: name })}>
                {name}
              </button>
            ))}
          </div>
        )}
      </header>
      <main ref={list} onScroll={(e) => (kept.scroll = e.currentTarget.scrollTop)}>
        <Gear found={exercisesText(found.length)} value={gear} onChange={(gear) => change({ gear })} />
        <div className="exs many">
          {found.map((e) => (
            <button key={e.id} onClick={() => go(`/exercise/${e.id}`)}>
              <Tile ex={e.id} />
              <div>
                <h3>{e.name}</h3>
                <small>{aboutText(e)}</small>
              </div>
            </button>
          ))}
        </div>
        {!found.length && (
          <button className="btn gr" onClick={() => change(start)}>
            Показать все упражнения
          </button>
        )}
      </main>
      <Tabs current="/exercises" />
    </div>
  )
}
