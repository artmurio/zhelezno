import { go } from '../router'
import { Icon } from './Icon'

const tabs = [
  { path: '/', icon: 'day', title: 'Сегодня' },
  { path: '/program', icon: 'dumbbell', title: 'Программа' },
  { path: '/exercises', icon: 'search', title: 'Упражнения' },
  { path: '/progress', icon: 'up', title: 'Прогресс' },
] as const

export const Tabs = ({ current }: { current: (typeof tabs)[number]['path'] }) => (
  <>
    <div className="fade" />
    <nav className="tabs" aria-label="Разделы">
      {tabs.map(({ path, icon, title }) => (
        <button key={path} aria-current={path === current ? 'page' : undefined} onClick={() => go(path, { replace: true })}>
          <Icon name={icon} />
          {title}
        </button>
      ))}
    </nav>
  </>
)
