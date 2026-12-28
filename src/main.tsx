import '@fontsource-variable/geist/wght.css'
import './style.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { isNewHere, startSync } from './sync'
import { cloud, connect, shown } from './telegram'

async function start() {
  await connect()
  const storage = cloud()
  const synced = storage && startSync(storage)
  // On a new phone the saved program comes first, otherwise the app would offer to pick one again.
  if (synced && isNewHere()) await Promise.race([synced, new Promise((resolve) => setTimeout(resolve, 5000))])
  createRoot(document.getElementById('app')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  shown()
}

void start()
