import { num } from '../core/format'
import { loading, warmUp } from '../core/plates'
import { barsStore, useBars } from '../core/store'
import { barFor } from '../data'

const sideText = (kg: number, bar: number) => {
  const { side } = loading(kg, bar)
  return side.length ? `по ${side.map(num).join(' + ')}` : 'пустой гриф'
}

/** What to put on the bar and how to warm up. */
export function Plates({ ex, kg, warm }: { ex: string; kg: number; warm: boolean }) {
  const bars = useBars()
  const bar = bars[ex] ?? barFor(ex)!
  const { side, rest } = loading(kg, bar)
  const sets = warm ? warmUp(kg, bar) : []
  return (
    <>
      <div className="plates">
        <span>{rest < 0 ? `Легче грифа ${num(bar)} кг` : side.length ? 'На сторону' : 'Пустой гриф'}</span>
        <span className="disks">
          {side.map((plate, i) => (
            <b key={i} className="n">
              {num(plate)}
            </b>
          ))}
        </span>
        {rest > 0 && <small>не хватает {num(rest)} кг</small>}
      </div>
      <div className="bar" role="group" aria-label="Вес грифа">
        <span>Гриф, кг</span>
        {[10, 15, 20, 25].map((option) => (
          <button key={option} aria-pressed={option === bar} onClick={() => barsStore.set({ ...bars, [ex]: option })}>
            {option}
          </button>
        ))}
      </div>
      {warm && (
        <div className="warm">
          <h3>Разминка</h3>
          {sets.length ? (
            <ul>
              {sets.map(([weight, reps]) => (
                <li key={weight}>
                  <b className="n">
                    {num(weight)} кг × {reps}
                  </b>
                  <span>{sideText(weight, bar)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p>Вес лёгкий, хватит подхода с пустым грифом</p>
          )}
        </div>
      )}
    </>
  )
}
