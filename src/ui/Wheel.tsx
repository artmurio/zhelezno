import { useEffect, useRef, useState } from 'react'
import { barFor, exercise, firstWeight, isCardio, weightsFor } from '../data'
import { clock, num } from '../core/format'
import type { DoneSet } from '../core/types'
import { Plates } from './Plates'
import { Sheet } from './Sheet'

const row = 44

function Column({ label, options, value, per = 1, onChange }: { label: string; options: number[]; value: number; per?: number; onChange: (value: number) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current!.scrollTop = Math.max(0, options.indexOf(value)) * row
    // From here on the finger controls the position.
  }, [])
  const at = () => Math.max(0, Math.min(options.length - 1, Math.round(ref.current!.scrollTop / row)))
  return (
    <div
      className="wheel n"
      ref={ref}
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuenow={value / per}
      onScroll={() => onChange(options[at()])}
      onKeyDown={(event) => {
        const by = { ArrowDown: 1, ArrowUp: -1 }[event.key]
        if (!by) return
        event.preventDefault()
        ref.current!.scrollTop = (at() + by) * row
      }}
    >
      {options.map((option, i) => (
        <div key={option} onClick={() => (ref.current!.scrollTop = i * row)}>{per > 1 && option % per ? clock(option) : num(option / per)}</div>
      ))}
    </div>
  )
}

interface Props {
  ex: string
  title: string
  kg: number | null
  reps: number
  /** The set is still ahead: show the plates for it. `first` adds the warm-up. */
  ahead?: 'first' | 'later'
  onDone: (set: DoneSet) => void
  onDelete?: () => void
  onClose: () => void
}

/** Picking weight and reps with a wheel. */
export function Wheel({ ex, title, kg, reps, ahead, onDone, onDelete, onClose }: Props) {
  const e = exercise(ex)
  const start = kg ?? firstWeight(e)
  const picked = useRef<DoneSet>([start, reps])
  const [weight, setWeight] = useState(start)
  const plates = ahead && barFor(ex) !== null
  const weights = weightsFor(e, start)
  const amounts = e.unit === 'sec' ? Array.from({ length: isCardio(e) ? 180 : 60 }, (_, i) => e.step * (i + 1)).concat(reps % e.step ? reps : []).sort((a, b) => a - b) : Array.from({ length: 100 }, (_, i) => i + 1)
  const columns = [
    ...(e.unit === 'kg' ? [{ at: 0 as const, label: 'Вес, кг', options: weights, value: start }] : []),
    { at: 1 as const, label: isCardio(e) ? 'Минуты' : e.unit === 'sec' ? 'Секунды' : 'Повторы', options: amounts, value: reps, per: isCardio(e) ? 60 : 1 },
  ]
  const grid = { gridTemplateColumns: `repeat(${columns.length}, 1fr)` }
  return (
    <Sheet label={title} onClose={onClose}>
      <h2>{title}</h2>
      <div className="lab" style={grid}>
        {columns.map((c) => (
          <span key={c.at}>{c.label}</span>
        ))}
      </div>
      <div className="wheels" style={grid}>
        {columns.map(({ at, ...column }) => (
          <Column
            key={at}
            {...column}
            onChange={(value) => {
              picked.current[at] = value
              if (!at) setWeight(value)
            }}
          />
        ))}
      </div>
      {plates && <Plates ex={ex} kg={weight} warm={ahead === 'first'} />}
      <div className={plates ? 'stick' : ''}>
        <button className="btn" onClick={() => onDone([...picked.current])}>
          Готово
        </button>
      </div>
      {onDelete && (
        <button className="btn gr danger" onClick={onDelete}>
          Удалить подход
        </button>
      )}
    </Sheet>
  )
}
