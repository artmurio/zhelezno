import { useRef, useState } from 'react'
import { toggleLike, useHistory, useLikes } from '../core/store'
import { entries } from '../core/history'
import { exercise, muscleName } from '../data'
import { back, go } from '../router'
import { AddTo } from '../ui/AddTo'
import { Figure } from '../ui/Figure'
import { Icon } from '../ui/Icon'

export function Exercise({ id }: { id: string }) {
  const e = exercise(id)
  const practised = entries(useHistory(), id).length > 0
  const [mistake, setMistake] = useState<(typeof e.mistakes)[number] | null>(null)
  const liked = useLikes().includes(id)
  const [adding, setAdding] = useState(false)
  const [muscle, setMuscle] = useState(0)
  const top = useRef<HTMLElement>(null)
  return (
    <div className="scr">
      <main style={{ paddingBottom: 32 }} ref={top}>
        <div className="top">
          <button className="round back" onClick={() => back('/exercises')} aria-label="Назад">
            <Icon name="back" />
          </button>
          <button className="pill" onClick={() => setAdding(true)}>
            Добавить в тренировку
          </button>
          <button className="round like" onClick={() => toggleLike(id)} aria-pressed={liked} aria-label="В избранное">
            <Icon name="heart" />
          </button>
        </div>
        <div className="stage">
          <Figure id={id} mistake={mistake} muscle={muscle} onMuscle={setMuscle} />
          {mistake && (
            <>
              <p className="bad" role="status">
                {mistake.label}
              </p>
              <button className="good" onClick={() => setMistake(null)}>
                Показать правильно
              </button>
            </>
          )}
        </div>
        <h1 style={{ padding: '20px 4px 0' }}>{e.name}</h1>
        <div className="wrap mus" role="group" aria-label="Какие мышцы работают">
          {e.muscles.map((m, i) => (
            <button
              key={m.name}
              aria-pressed={muscle === i + 1}
              onClick={() => {
                setMistake(null)
                setMuscle(muscle === i + 1 ? 0 : i + 1)
              }}
            >
              {muscleName(m.name)}
            </button>
          ))}
        </div>
        {e.setup.length > 0 && (
          <>
            <h2 className="sec">Исходное положение</h2>
            <ul className="tips">
              {e.setup.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
            <h2 className="sec">Выполнение</h2>
            <ul className="tips">
              {e.cues.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </>
        )}
        {e.mistakes.length > 0 && (
          <>
            <h2 className="sec">Частые ошибки</h2>
            <p className="sub">Нажми на ошибку, чтобы её увидеть</p>
            <div className="wrap" role="group" aria-label="Частые ошибки">
              {e.mistakes.map((m) => (
                <button key={m.id} aria-pressed={mistake?.id === m.id} onClick={() => {
                    setMuscle(0)
                    setMistake(mistake?.id === m.id ? null : m)
                    top.current?.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
                  }}>
                  {m.label}
                </button>
              ))}
            </div>
          </>
        )}
        {practised && (
          <button className="btn gr" style={{ marginTop: 24 }} onClick={() => go(`/progress/${id}`)}>
            Мои результаты
          </button>
        )}
      </main>
      {adding && <AddTo ex={id} onClose={() => setAdding(false)} />}
    </div>
  )
}
