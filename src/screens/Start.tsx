import { useState } from 'react'
import { saveProgram } from '../actions'
import { exercise } from '../data'
import { programs, type PresetProgram } from '../data/programs'
import { dayFull } from '../core/dates'
import { workoutsText } from '../core/format'
import { fromPreset } from '../core/program'
import { useHasProgram } from '../core/store'
import { back, go } from '../router'
import { Icon } from '../ui/Icon'
import { Sheet } from '../ui/Sheet'

function Preview({ preset, onClose }: { preset: PresetProgram; onClose: () => void }) {
  const replacing = !!useHasProgram()
  return (
    <Sheet label={preset.title} onClose={onClose}>
      <h2>{preset.title}</h2>
      <p>{preset.about}.</p>
      <div className="plan">
        {preset.workouts.map((w) => (
          <section key={w.title}>
            <div className="hd">
              <h3>{w.title}</h3>
              <span>{dayFull[w.day]}</span>
            </div>
            <ul>
              {w.rows.map(([ex, sets, reps]) => (
                <li key={ex}>
                  {exercise(ex).name}
                  <span>
                    {sets} × {reps}
                    {exercise(ex).unit === 'sec' && ' с'}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="stick">
        {replacing && <p style={{ padding: '0 4px 10px' }}>Нынешняя программа удалится, записи тренировок останутся.</p>}
        <button
          className="btn"
          onClick={() => {
            saveProgram(fromPreset(preset))
            go(replacing ? '/program' : '/', { replace: true })
          }}
        >
          Выбрать программу
        </button>
        <button className="btn gr" onClick={onClose}>
          Закрыть
        </button>
      </div>
    </Sheet>
  )
}

/** Choosing a ready program: at first launch and later from the program screen. */
export function Start() {
  const chosen = useHasProgram()
  const [open, setOpen] = useState<PresetProgram | null>(null)
  return (
    <div className="scr">
      <main style={chosen ? { paddingBottom: 32 } : undefined}>
        {chosen && (
          <button className="round back" onClick={() => back('/program')} aria-label="Назад">
            <Icon name="back" />
          </button>
        )}
        <div className="head">
          <h1 style={chosen ? { paddingTop: 10 } : undefined}>Выбери программу</h1>
          <p style={{ marginTop: 6 }}>Упражнения и дни можно поменять в любой момент.</p>
        </div>
        <div style={{ marginTop: 18 }}>
          {programs.map((p) => (
            <button key={p.id} className="card pick" onClick={() => setOpen(p)}>
              <div className="hd">
                <h2>{p.title}</h2>
                <span>{workoutsText(p.workouts.length)}</span>
              </div>
              <p>{p.about}</p>
            </button>
          ))}
        </div>
        {!chosen && (
          <button
            className="btn gr gap"
            onClick={() => {
              saveProgram([])
              go('/program', { replace: true })
            }}
          >
            Собрать свою
          </button>
        )}
      </main>
      {!chosen && (
        <div className="foot">
          <button className="btn" onClick={() => go('/exercises')}>
            Смотреть упражнения
          </button>
        </div>
      )}
      {open && <Preview preset={open} onClose={() => setOpen(null)} />}
    </div>
  )
}
