import { useEffect, useRef, useState } from 'react'
import { exercise, muscleName, poster } from '../data'
import type { ExercisePlayer, Mistake } from '../player'

/** One canvas for the whole app: an iPhone allows only a few. The 3D code loads separately, it is heavier than everything else. */
let shared: Promise<ExercisePlayer> | undefined
/** Who is listening for taps on muscles. */
let onPick = (_: number) => {}
const player = () =>
  (shared ??= import('../player')
    .then(({ ExercisePlayer }) => new ExercisePlayer(document.createElement('canvas'), { data: './data', accent: 0xff4a30, onMuscle: (muscle) => onPick(muscle) }))
    .catch((error) => {
      shared = undefined
      throw error
    }))

interface Props {
  id: string
  mistake?: Mistake | null
  /** Number of the muscle to show alone. 0 means all. */
  muscle: number
  onMuscle: (muscle: number) => void
  /** The screen around scrolls, so vertical moves are left to it. */
  scrolls?: boolean
}

/** A live figure: one finger turns it, two zoom, a tap shows a muscle. A picture stands in until 3D loads. */
export function Figure({ id, mistake = null, muscle, onMuscle, scrolls = false }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const current = useRef<ExercisePlayer>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let left = false
    const place = box.current!
    const e = exercise(id)
    setState('loading')
    const show = async () => {
      const it = await player()
      if (left) return
      const { canvas } = it
      canvas.setAttribute('role', 'img')
      canvas.setAttribute('aria-label', `${e.name} в 3D. Потяните, чтобы повернуть, нажмите на мышцу, чтобы узнать название.`)
      canvas.style.visibility = 'hidden'
      canvas.style.touchAction = scrolls ? 'pan-y' : 'none'
      place.append(canvas)
      const done = await it.load(id, 'male', e.muscles.map((m) => m.share))
      if (left || !done) return
      it.play()
      canvas.style.visibility = ''
      current.current = it
      setState('ready')
    }
    show().catch((error) => {
      if (left) return
      console.error(error)
      setState('failed')
    })
    return () => {
      left = true
      current.current?.pause()
      current.current = null
      place.querySelector('canvas')?.remove()
    }
  }, [id, attempt, scrolls])

  useEffect(() => {
    if (state === 'ready') current.current?.compare(mistake)
  }, [state, mistake])

  useEffect(() => {
    if (state === 'ready') current.current?.select(muscle)
  }, [state, muscle])

  useEffect(() => {
    onPick = (hit) => !mistake && onMuscle(hit === muscle ? 0 : hit)
    return () => void (onPick = () => {})
  }, [mistake, muscle, onMuscle])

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
      {state !== 'ready' && <img key={id} src={poster(id)} alt="" />}
      {!!muscle && !mistake && (
        <p className="what" role="status">
          {muscleName(exercise(id).muscles[muscle - 1].name)}
        </p>
      )}
      {state === 'failed' && (
        <button className="retry" onClick={() => setAttempt(attempt + 1)}>
          3D не загрузилось. Повторить
        </button>
      )}
    </div>
  )
}
