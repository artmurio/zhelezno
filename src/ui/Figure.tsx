import { useCallback, useEffect } from 'react'
import { exercise, muscleName, poster } from '../data'
import type { Mistake } from '../player'
import { useModel } from './model'
import { Retry } from './Retry'

interface Props {
  id: string
  mistake?: Mistake | null
  /** Number of the muscle to show alone. 0 means all. */
  muscle: number
  onMuscle: (muscle: number) => void
}

/** A live figure: one finger turns it, two zoom, a tap shows a muscle. A picture stands in until 3D loads. */
export function Figure({ id, mistake = null, muscle, onMuscle }: Props) {
  const e = exercise(id)
  const { box, current, state, sex, retry } = useModel({
    id,
    label: `${e.name} в 3D. Потяни, чтобы повернуть, нажми на мышцу, чтобы узнать название.`,
    opacity: e.muscles.map((m) => m.share),
    onMuscle: useCallback((hit: number) => !mistake && onMuscle(hit === muscle ? 0 : hit), [mistake, muscle, onMuscle]),
  })

  useEffect(() => {
    if (state === 'ready') current.current?.compare(mistake)
  }, [state, mistake])

  useEffect(() => {
    if (state === 'ready') current.current?.select(muscle)
  }, [state, muscle])

  useEffect(() => {
    // Two fingers zoom the figure instead of moving the page.
    const place = box.current!
    const pinch = (event: TouchEvent) => event.touches.length > 1 && event.preventDefault()
    place.addEventListener('touchmove', pinch, { passive: false })
    return () => place.removeEventListener('touchmove', pinch)
  }, [])

  return (
    // The mouse wheel scrolls the page and never reaches the figure.
    <div className="figure" ref={box} onWheelCapture={(event) => event.stopPropagation()}>
      {state !== 'ready' && <img key={id} src={poster(id, sex)} alt="" />}
      {!!muscle && !mistake && (
        <p className="what" role="status">
          {muscleName(e.muscles[muscle - 1].name)}
        </p>
      )}
      {state === 'failed' && <Retry onClick={retry} />}
    </div>
  )
}
