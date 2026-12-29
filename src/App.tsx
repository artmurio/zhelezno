import { useEffect, useLayoutEffect } from 'react'
import { finishHold, finishRest } from './actions'
import { doneSets, holdLeft, isForgotten, restLeft } from './core/session'
import { historyStore, sessionStore, useHasProgram, useHistory, useProgram } from './core/store'
import { knownExercise } from './data'
import { go, usePath } from './router'
import { Editor } from './screens/Editor'
import { Exercise } from './screens/Exercise'
import { Exercises } from './screens/Exercises'
import { Lift } from './screens/Lift'
import { Program } from './screens/Program'
import { Progress } from './screens/Progress'
import { Record } from './screens/Record'
import { Start } from './screens/Start'
import { Today } from './screens/Today'
import { Train } from './screens/Train'
import { Toast } from './ui/Toast'

/** Rest and timed sets end on time on any screen. */
function useTimers() {
  useEffect(() => {
    const check = () => {
      const session = sessionStore.get()
      if (session?.restEnd && restLeft(session, Date.now()) <= 0) finishRest()
      else if (session?.hold && holdLeft(session, Date.now()) <= 0) finishHold()
    }
    check()
    const timer = setInterval(check, 200)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
}

export function App() {
  useTimers()
  const path = usePath()
  // An unfinished workout opens by itself.
  useLayoutEffect(() => {
    const session = sessionStore.get()
    if (!session) return
    // Opened long ago and left without a single set: nothing to keep.
    if (!doneSets(session) && isForgotten(session, Date.now())) sessionStore.set(null)
    else if (path === '/') go('/train', { replace: true })
    // Only at launch: later one may leave the workout for the Today screen.
  }, [])
  return (
    <>
      <Screen key={path} path={path} />
      <Toast />
    </>
  )
}

function Screen({ path }: { path: string }) {
  const chosen = useHasProgram()
  const program = useProgram()
  const history = useHistory()
  const [, page, id] = path.split('/')
  if (page === 'exercise' && knownExercise(id))
    return <Exercise id={id} />
  if (page === 'train' && sessionStore.get()) return <Train />
  if (page === 'record') {
    const record = history.find((r) => r.id === Number(id))
    if (record) return <Record record={record} />
  }
  if (page === 'exercises') return <Exercises />
  if (!chosen || page === 'start') return <Start />
  if (page === 'program') {
    const workout = program.find((w) => w.id === id)
    return workout ? <Editor workout={workout} /> : <Program />
  }
  if (page === 'progress') return id && knownExercise(id) && historyStore.get().length ? <Lift ex={id} /> : <Progress />
  return <Today />
}
