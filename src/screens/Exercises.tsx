import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { exercisesText } from '../core/format'
import { sexStore, useLikes, useSex } from '../core/store'
import { exercises, groups, muscleName } from '../data'
import { inGroup, search, trains } from '../data/search'
import { go } from '../router'
import { Body } from '../ui/Body'
import { Gear } from '../ui/Gear'
import { Tabs } from '../ui/Tabs'
import { Tile } from '../ui/Tile'
import { aboutText } from '../ui/words'

const all = 'Все'
const liked = 'Избранное'
const start = { query: '', group: all, muscle: '', gear: '' }
/** Muscles that are seen from behind. */
const behind = ['Upper Back', 'Lats', 'Lower Back', 'Traps', 'Rear Delts', 'Triceps', 'Glutes', 'Hamstrings', 'Calves']
/** The filter and the scroll position last while the app is open, so returning from an exercise lands in the same place. */
const kept = { filter: start, scroll: 0 }

export function Exercises() {
  const [filter, setFilter] = useState(kept.filter)
  const list = useRef<HTMLElement>(null)
  const chips = useRef<HTMLDivElement>(null)
  const { query, group, muscle, gear } = filter
  const [side, setSide] = useState(() => ({ back: muscle ? behind.includes(muscle) : group === 'Спина' }))
  const typed = !!query.trim()
  const likes = useLikes()
  const sex = useSex()
  useLayoutEffect(() => {
    list.current!.scrollTop = kept.scroll
  }, [])
  useLayoutEffect(() => {
    chips.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [group])
  const change = (patch: Partial<typeof start>) => {
    kept.filter = { ...kept.filter, ...patch }
    setFilter(kept.filter)
    list.current!.scrollTop = 0
  }
  const pick = useCallback((name: string) => {
    const again = kept.filter.muscle === name
    change({ muscle: again ? '' : name, group: again ? all : groups.find((g) => g.muscles.includes(name))!.title })
  }, [])
  const lit = muscle ? [muscle] : (groups.find((g) => g.title === group)?.muscles ?? [])
  const found = search(
    query,
    // A typed query searches everywhere, as in the exercise picker.
    exercises.filter((e) => (typed || (muscle ? trains(e, muscle) : group === liked ? likes.includes(e.id) : inGroup(e, group))) && (!gear || e.gear === gear)),
  )
  return (
    <div className="scr">
      <header className="find">
        <h1>Упражнения</h1>
        <input className="search" type="search" value={query} onChange={(e) => change({ query: e.target.value })} placeholder="Название, мышца или инвентарь" aria-label="Поиск упражнения" enterKeyHint="search" autoCorrect="off" />
        {!typed && (
          <div className="chips" ref={chips} role="group" aria-label="Мышцы">
            {[all, liked, ...groups.map((g) => g.title)].map((name) => (
              <button key={name} aria-pressed={name === group} onClick={() => {
                  change({ group: name, muscle: '' })
                  setSide({ back: name === 'Спина' })
                }}>
                {name}
              </button>
            ))}
          </div>
        )}
      </header>
      <main ref={list} onScroll={(e) => (kept.scroll = e.currentTarget.scrollTop)}>
        {!typed && group !== liked && (
          <div className="stage map">
            <Body levels={Object.fromEntries(lit.map((name) => [name, 1]))} side={side} onMuscle={pick} />
            <div className="sex" role="group" aria-label="Фигура">
              {(['male', 'female'] as const).map((option) => (
                <button key={option} aria-pressed={sex === option} onClick={() => sexStore.set(option)} aria-label={option === 'male' ? 'Мужчина' : 'Женщина'}>
                  {option === 'male' ? 'М' : 'Ж'}
                </button>
              ))}
            </div>
            <p className="what">{muscle ? muscleName(muscle) : 'Нажми на мышцу'}</p>
          </div>
        )}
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
        {!found.length && group === liked && !typed && !likes.length && <p style={{ padding: '4px 4px 16px' }}>Открой упражнение и нажми на сердечко, оно появится здесь.</p>}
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
