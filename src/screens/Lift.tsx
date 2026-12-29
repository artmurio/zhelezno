import { useState } from 'react'
import { dayMonth, dayMonthShort } from '../core/dates'
import { round } from '../core/format'
import { entries, mainValue, trend } from '../core/history'
import { useHistory } from '../core/store'
import { exercise } from '../data'
import { back, go } from '../router'
import { Icon } from '../ui/Icon'
import { Tile } from '../ui/Tile'
import { mainText, setShort, unitText, valueText } from '../ui/words'
import { gainText } from './Progress'

const box = { left: 44, right: 308, top: 32, bottom: 128, label: 160 }

function Plot({ ex, points }: { ex: string; points: { time: number; value: number }[] }) {
  const [picked, setPicked] = useState(points.length - 1)
  const values = points.map((p) => p.value)
  const [low, high] = [Math.min(...values), Math.max(...values)]
  const [from, to] = [points[0].time, points.at(-1)!.time]
  // Points are placed by date, so a month off is visible.
  const x = (i: number) => box.left + ((points[i].time - from) / (to - from)) * (box.right - box.left)
  const middle = (i: number) => (i < 0 ? 0 : i >= points.length - 1 ? 322 : (x(i) + x(i + 1)) / 2)
  const y = (v: number) => (high === low ? (box.top + box.bottom) / 2 : box.bottom - ((v - low) / (high - low)) * (box.bottom - box.top))
  const at = points[picked]
  const labelX = Math.max(62, Math.min(286, x(picked)))
  // On a dense chart only the chosen point is marked.
  const dots = points.map((_, i) => i).filter((i) => i === picked || points.length <= 16)
  return (
    <svg className="plot" viewBox="0 0 322 168" role="img" aria-label={`От ${valueText(ex, values[0])} до ${valueText(ex, values.at(-1)!)} ${unitText(ex)}`}>
      {[...new Set([low, high])].map((v) => (
        <g key={v}>
          <path d={`M38 ${y(v)}H316`} stroke="#e6e6e8" strokeWidth="1" />
          <text x="0" y={y(v) + 4.5} fill="#636569" stroke="none" fontSize="13">
            {valueText(ex, v)}
          </text>
        </g>
      ))}
      <path d={points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join('')} stroke="#141517" strokeWidth="2" />
      {dots.map((i) => (
        <circle key={i} cx={x(i)} cy={y(points[i].value)} r={i === picked ? 6 : 4} fill={i === picked ? '#ff5a1f' : '#141517'} stroke="#fff" strokeWidth="2" />
      ))}
      <text x={labelX} y={y(at.value) - 13} fill="#141517" stroke="#fff" strokeWidth="6" paintOrder="stroke" fontSize="14" fontWeight="500" textAnchor="middle">
        {valueText(ex, at.value)} {unitText(ex)}
      </text>
      <text x={labelX} y={box.label} fill="#636569" stroke="none" fontSize="13" textAnchor="middle">
        {dayMonthShort(at.time)}
      </text>
      {labelX > 130 && (
        <text x={box.left} y={box.label} fill="#636569" stroke="none" fontSize="13">
          {dayMonthShort(from)}
        </text>
      )}
      {points.map((_, i) => (
        <rect key={i} x={middle(i - 1)} y="0" width={middle(i) - middle(i - 1)} height="168" fill="transparent" stroke="none" onPointerEnter={() => setPicked(i)} onClick={() => setPicked(i)} />
      ))}
    </svg>
  )
}

/** How one exercise grows. */
export function Lift({ ex }: { ex: string }) {
  const history = useHistory()
  const all = entries(history, ex)
  const { points, gain } = trend(history, ex, Date.now())
  const e = exercise(ex)
  const last = all.at(-1)
  return (
    <div className="scr">
      <main style={{ paddingBottom: 32 }}>
        <button className="round back" onClick={() => back('/progress')} aria-label="Назад к прогрессу">
          <Icon name="back" />
        </button>
        <h1 style={{ padding: '18px 4px 0' }}>{e.name}</h1>
        {!last && <p className="sub">Записей нет</p>}
        {last && (
          <>
            <div className="hero2">
              <div>
                <b className="n">
                  {mainText(ex, last.best)}
                  <i> {unitText(ex)}</i>
                </b>
                <p style={{ marginTop: 8 }}>{gainText(ex, round(gain), points)}</p>
              </div>
              <button onClick={() => go(`/exercise/${ex}`)} aria-label="Техника упражнения">
                <Tile ex={ex} eager />
              </button>
            </div>
            {points.length > 1 && (
              <section className="card pan">
                <h3>{e.unit === 'kg' ? 'Рабочий вес, кг' : e.unit === 'sec' ? 'Лучшее время' : 'Максимум повторов'}</h3>
                <Plot ex={ex} points={points.map((p) => ({ time: p.time, value: mainValue(ex, p.best) }))} />
              </section>
            )}
            <h2 className="sec">История</h2>
            <ul className="list">
              {[...all].reverse().map((entry) => (
                <li key={entry.time}>
                  <button onClick={() => go(`/record/${entry.time}`)}>
                    <div className="tx">
                      <h3>{dayMonth(entry.time)}</h3>
                      <small>{entry.sets.map((set) => setShort(ex, set)).join(', ')}</small>
                    </div>
                    <span className="n">
                      {mainText(ex, entry.best)}
                      <i> {unitText(ex)}</i>
                    </span>
                    <Icon name="next" className="chev" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
    </div>
  )
}
