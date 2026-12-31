import { useEffect, useRef, useState } from 'react'
import { useSex } from '../core/store'
import { sexFor } from '../data'
import type { ExercisePlayer } from '../player'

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

interface Options {
  id: string
  label: string
  /** Strength of each muscle, from 0 to 1. */
  opacity: number[]
  /** A model that stands still is drawn only when something changes. */
  still?: boolean
  onMuscle: (muscle: number) => void
}

/** Puts the 3D canvas into `box` and loads a model. */
export function useModel({ id, label, opacity, still, onMuscle }: Options) {
  const box = useRef<HTMLDivElement>(null)
  const current = useRef<ExercisePlayer>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [attempt, setAttempt] = useState(0)
  const sex = sexFor(id, useSex())

  useEffect(() => {
    let left = false
    const place = box.current!
    setState('loading')
    const show = async () => {
      const it = await player()
      if (left) return
      const { canvas } = it
      canvas.setAttribute('role', 'img')
      canvas.setAttribute('aria-label', label)
      canvas.style.visibility = 'hidden'
      place.append(canvas)
      const done = await it.load(id, sex, opacity)
      if (left || !done) return
      if (still) it.pause()
      else it.play()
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
  }, [id, sex, attempt])

  useEffect(() => {
    onPick = onMuscle
    return () => void (onPick = () => {})
  }, [onMuscle])

  return { box, current, state, sex, retry: () => setAttempt(attempt + 1) }
}
