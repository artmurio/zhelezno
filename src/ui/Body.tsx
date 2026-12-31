import { useCallback, useEffect } from 'react'
import { muscles, poster } from '../data'
import { Icon } from './Icon'
import { useModel } from './model'
import { Retry } from './Retry'

interface Props {
  /** How bright each muscle is, from 0 to 1. The rest stay grey. */
  levels: Record<string, number>
  /** The side to show. A new object turns the body again. */
  side?: { back: boolean }
  onMuscle: (muscle: string) => void
}

const front = { back: false }

/** The muscle map: a finger turns it sideways, a tap picks a muscle. */
export function Body({ levels, side = front, onMuscle }: Props) {
  const shades = muscles.map((name) => levels[name] ?? 0)
  const { box, current, state, sex, retry } = useModel({
    id: 'body',
    label: 'Карта мышц в 3D. Потяни вбок, чтобы повернуть, нажми на мышцу, чтобы выбрать.',
    opacity: shades,
    still: true,
    onMuscle: useCallback((hit: number) => hit && onMuscle(muscles[hit - 1]), [onMuscle]),
  })

  useEffect(() => {
    if (state === 'ready') current.current?.shade(shades)
  }, [state, shades.join()])

  useEffect(() => {
    if (state === 'ready') current.current?.turn(side.back)
  }, [state, side])

  return (
    <div className="figure map" ref={box} onWheelCapture={(event) => event.stopPropagation()}>
      {state !== 'ready' && <img src={poster('body', sex)} alt="" />}
      {state === 'ready' && (
        <button className="round flip" onClick={() => current.current?.turn()} aria-label="Повернуть другой стороной">
          <Icon name="turn" />
        </button>
      )}
      {state === 'failed' && <Retry onClick={retry} />}
    </div>
  )
}
