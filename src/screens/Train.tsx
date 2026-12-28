import { useEffect, useState } from 'react'
import * as act from '../actions'
import { clock, num, plural, round, setsText } from '../core/format'
import { lastSets } from '../core/history'
import { fresh, setsIn } from '../core/program'
import { doneSets, elapsed, fill, holdLeft, isFull, nextOpen, restLeft } from '../core/session'
import { useHistory, useSession } from '../core/store'
import type { DoneSet, Session } from '../core/types'
import { exercise, firstWeight } from '../data'
import { go } from '../router'
import { Figure } from '../ui/Figure'
import { Icon } from '../ui/Icon'
import { Picker } from '../ui/Picker'
import { Confirm, Sheet } from '../ui/Sheet'
import { Tile } from '../ui/Tile'
import { Wheel } from '../ui/Wheel'
import { setLong, setShort } from '../ui/words'

/** The clock ticks apart from the screen: once a second only the digits change. */
function useNow() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(timer)
  }, [])
  return now
}

/** Keeps the screen on during a workout. */
function useAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined
    let left = false
    const ask = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const got = await navigator.wakeLock?.request('screen')
        if (left) void got?.release()
        else lock = got
      } catch {
        // The phone may refuse, for example on a low battery.
      }
    }
    void ask()
    document.addEventListener('visibilitychange', ask)
    return () => {
      left = true
      document.removeEventListener('visibilitychange', ask)
      void lock?.release()
    }
  }, [])
}

const Clock = ({ session }: { session: Session }) => {
  const now = useNow()
  return <span role="timer">{clock(elapsed(session, now) / 1000)}</span>
}

function Rest({ session, next, onNext }: { session: Session; next: string; onNext: () => void }) {
  const left = restLeft(session, useNow())
  const seconds = Math.ceil(left / 1000)
  return (
    <>
      <section className="rest">
        <span className={`n ${seconds <= 10 ? 'end' : ''}`} role="timer" aria-label="Отдых">
          {clock(seconds)}
        </span>
        <div className="line">
          <b style={{ width: `${Math.max(0, Math.min(100, (100 * left) / session.restFor))}%` }} />
        </div>
        <button className="nxt" onClick={onNext}>
          {next}
          <Icon name="next" />
        </button>
      </section>
      <div className="two">
        <button className="btn lt" onClick={act.addRest}>
          +15 секунд
        </button>
        <button className="btn lt" onClick={act.skipRest}>
          Пропустить
        </button>
      </div>
    </>
  )
}

function Hold({ session }: { session: Session }) {
  const now = useNow()
  const { start, end } = session.hold!
  const ready = start - (session.paused || now)
  const left = holdLeft(session, now)
  const seconds = Math.ceil((ready > 0 ? ready : left) / 1000)
  return (
    <>
      <section className="rest">
        <span className={`n ${ready > 0 ? 'soon' : seconds <= 5 ? 'end' : ''}`} role="timer" aria-label="Осталось">
          {clock(seconds)}
        </span>
        <div className="line">
          <b style={{ width: `${Math.max(0, Math.min(100, (100 * left) / (end - start)))}%` }} />
        </div>
        <p className="nxt">{ready > 0 ? 'Приготовьтесь' : 'Подход запишется сам'}</p>
      </section>
      <button className="btn lt" onClick={act.stopHold}>
        Остановить
      </button>
    </>
  )
}

type Open = { kind: 'next' } | { kind: 'set'; at: number; k: number } | { kind: 'list' } | { kind: 'end' } | { kind: 'add' } | { kind: 'swap'; at: number } | null

export function Train() {
  const session = useSession()
  const history = useHistory()
  const [open, setOpen] = useState<Open>(null)
  const [picked, setPicked] = useState({ ex: '', muscle: 0 })
  useAwake()
  if (!session) return null

  const close = () => setOpen(null)
  const { items, log, restEnd, hold } = session
  const upcoming = nextOpen(session)
  // During the rest the screen shows what comes next.
  const hop = !!restEnd && isFull(session) && upcoming >= 0
  const shown = hop ? fill({ ...session, at: upcoming }, history) : session
  const { at, kg, reps } = shown
  const item = items[at]
  const e = exercise(item.ex)
  const done = log[at]
  const last = lastSets(history, item.ex)
  const before = last[Math.min(done.length, last.length - 1)] as DoneSet | undefined
  const target = kg === null ? `${item.reps} ${plural(item.reps, 'повтор', 'повтора', 'повторов')}` : setLong(item.ex, [kg, reps])

  const status = restEnd
    ? hop
      ? 'Следующее упражнение'
      : `Отдых перед подходом ${done.length + 1}`
    : isFull(shown)
      ? 'Все подходы записаны'
      : before
        ? null
        : done.length
          ? `Подход ${done.length + 1} из ${item.sets}`
          : e.unit === 'kg'
            ? 'Первый раз: начните с лёгкого веса'
            : 'Первый раз'

  return (
    <div className={`scr live ${restEnd ? 'resting' : ''}`}>
      <header className="top">
        <button className="round" onClick={() => setOpen({ kind: 'end' })} aria-label="Закончить тренировку">
          <Icon name="close" />
        </button>
        <button className="clk n" onClick={act.togglePause} aria-label={session.paused ? 'Продолжить' : 'Пауза'}>
          <Icon name={session.paused ? 'play' : 'pause'} />
          <Clock session={session} />
        </button>
        <button className="round" onClick={() => setOpen({ kind: 'list' })} aria-label="Упражнения и записанные подходы">
          <Icon name="list" />
        </button>
      </header>
      <div className="seg" role="img" aria-label={`Записано ${doneSets(session)} из ${setsIn(items)}`}>
        {items.map((x, i) => (
          <i key={i}>
            <b style={{ width: `${Math.min(100, (100 * log[i].length) / x.sets)}%` }} />
          </i>
        ))}
      </div>
      <div className="tile hero">
        <Figure id={item.ex} muscle={picked.ex === item.ex ? picked.muscle : 0} onMuscle={(muscle) => setPicked({ ex: item.ex, muscle })} />
        {!restEnd && !hold && items.length > 1 && (
          <div className="hop">
            <button disabled={!at} onClick={() => act.goTo(at - 1)} aria-label="Предыдущее упражнение">
              <Icon name="back" />
            </button>
            <button disabled={at === items.length - 1} onClick={() => act.goTo(at + 1)} aria-label="Следующее упражнение">
              <Icon name="next" />
            </button>
          </div>
        )}
        <button className="hint" onClick={() => go(`/exercise/${item.ex}`)} aria-label={`Техника: ${e.name}`}>
          <Icon name="info" />
          Техника
        </button>
      </div>
      <div className="name">
        <h2>{e.name}</h2>
        <p>
          {status ?? (
            <>
              В прошлый раз <span className="n">{setLong(item.ex, before!)}</span>
            </>
          )}
        </p>
      </div>
      <div className="sets">
        {Array.from({ length: Math.max(item.sets, done.length) }, (_, k) =>
          done[k] ? (
            <button key={k} className="f" onClick={() => setOpen({ kind: 'set', at, k })} aria-label={`Подход ${k + 1}: ${setLong(item.ex, done[k])}, изменить`}>
              {setShort(item.ex, done[k])}
            </button>
          ) : (
            <span key={k} className={k === done.length ? 'c' : ''}>
              {k + 1}
            </span>
          ),
        )}
      </div>
      {restEnd ? (
        <Rest session={session} next={`Дальше: ${target}`} onNext={() => setOpen({ kind: 'next' })} />
      ) : hold ? (
        <Hold session={session} />
      ) : isFull(session) ? (
        <>
          <button className="btn lt" style={{ margin: '16px 0 10px' }} onClick={() => act.moreSets(at)}>
            Ещё подход
          </button>
          <button className="btn" onClick={upcoming >= 0 ? act.skipRest : act.finish}>
            {upcoming >= 0 ? `Дальше: ${exercise(items[upcoming].ex).name}` : 'Закончить тренировку'}
          </button>
        </>
      ) : (
        <>
          <section className={`card vals ${e.unit === 'kg' ? '' : 'one'}`}>
            {e.unit === 'kg' && (
              <Value
                label="Вес"
                value={kg === null ? '—' : num(kg)}
                unit={e.hands > 1 ? 'кг в каждой руке' : 'кг'}
                empty={kg === null}
                onPick={() => setOpen({ kind: 'next' })}
                onStep={(by) => act.setNext(at, kg === null ? firstWeight(e) : Math.max(0, round(kg + by * e.step)), reps)}
              />
            )}
            <Value
              label={e.unit === 'sec' ? 'Время' : 'Повторы'}
              value={e.unit === 'sec' ? clock(reps) : String(reps)}
              unit={e.unit === 'sec' ? 'время' : plural(reps, 'повтор', 'повтора', 'повторов')}
              onPick={() => setOpen({ kind: 'next' })}
              onStep={(by) => act.setNext(at, kg, Math.max(e.unit === 'sec' ? e.step : 1, reps + by * (e.unit === 'sec' ? e.step : 1)))}
            />
          </section>
          {e.unit === 'sec' ? (
            <div className="two">
              <button className="btn lt" onClick={() => act.logSet()}>
                Записать подход
              </button>
              <button className="btn" onClick={act.startHold}>
                Запустить
              </button>
            </div>
          ) : (
            <button className="btn" onClick={() => (kg === null ? setOpen({ kind: 'next' }) : act.logSet())}>
              {kg === null ? 'Выбрать вес' : 'Записать подход'}
            </button>
          )}
        </>
      )}

      {open?.kind === 'next' && (
        <Wheel
          ex={item.ex}
          title={`Подход ${done.length + 1}`}
          kg={kg}
          reps={reps}
          onClose={close}
          onDone={([kg, reps]) => {
            act.setNext(at, kg, reps)
            close()
          }}
        />
      )}
      {open?.kind === 'set' && log[open.at][open.k] && (
        <Wheel
          ex={items[open.at].ex}
          title={`Подход ${open.k + 1}`}
          kg={log[open.at][open.k][0]}
          reps={log[open.at][open.k][1]}
          onClose={close}
          onDone={([kg, reps]) => {
            act.editSet(open.at, open.k, kg, reps)
            close()
          }}
          onDelete={() => {
            close()
            act.removeSet(open.at, open.k)
          }}
        />
      )}
      {open?.kind === 'list' && (
        <Sheet label="Упражнения" onClose={close}>
          <h2>Упражнения</h2>
          <p>Нажмите на подход, чтобы исправить его</p>
          <div className="exs">
            {items.map((x, i) => (
              <div key={i}>
                <button
                  className="ex"
                  onClick={() => {
                    act.goTo(i)
                    close()
                  }}
                >
                  <Tile ex={x.ex} />
                  <div>
                    <h3>{exercise(x.ex).name}</h3>
                    <small>
                      {log[i].length} из {x.sets}
                      {i === session.at && ', сейчас'}
                    </small>
                  </div>
                </button>
                <div className="log">
                  {log[i].map((set, k) => (
                    <button key={k} className="n" onClick={() => setOpen({ kind: 'set', at: i, k })} aria-label={`Подход ${k + 1}: ${setLong(x.ex, set)}, изменить`}>
                      {setShort(x.ex, set)}
                    </button>
                  ))}
                  {!log[i].length && <button onClick={() => setOpen({ kind: 'swap', at: i })}>Заменить</button>}
                </div>
              </div>
            ))}
          </div>
          <button className="btn gr" style={{ marginBottom: 20 }} onClick={() => setOpen({ kind: 'add' })}>
            Добавить упражнение
          </button>
          <div className="stick">
            <button className="btn gr" onClick={close}>
              Закрыть
            </button>
          </div>
        </Sheet>
      )}
      {open?.kind === 'swap' && (
        <Picker
          title="Заменить упражнение"
          like={items[open.at].ex}
          taken={items.map((x) => x.ex)}
          onClose={close}
          onPick={(ex) => {
            act.swap(open.at, ex)
            close()
          }}
        />
      )}
      {open?.kind === 'add' && (
        <Picker
          title="Добавить упражнение"
          suits={items.map((x) => exercise(x.ex).muscles[0].name)}
          taken={items.map((x) => x.ex)}
          onClose={close}
          onPick={(ex) => {
            act.addItem(fresh(ex))
            setOpen({ kind: 'list' })
          }}
        />
      )}
      {open?.kind === 'end' &&
        (doneSets(session) ? (
          <Confirm title="Закончить тренировку?" text={`Сохраним ${setsText(doneSets(session))} из ${setsIn(items)}.`} yes="Закончить" no="Продолжить тренировку" onYes={act.finish} onClose={close} />
        ) : (
          <Confirm title="Выйти без записи?" text="Вы ещё не записали ни одного подхода." yes="Выйти" no="Продолжить тренировку" onYes={act.drop} onClose={close} />
        ))}
    </div>
  )
}

interface ValueProps {
  label: string
  value: string
  unit: string
  empty?: boolean
  onPick: () => void
  onStep: (by: number) => void
}

const Value = ({ label, value, unit, empty, onPick, onStep }: ValueProps) => (
  <div>
    <button className={`v n ${empty ? 'none' : ''}`} onClick={onPick} aria-label={`${label}: ${empty ? 'не выбран' : value}, выбрать`}>
      {value}
      <small>{unit}</small>
    </button>
    <div className="pm">
      <button disabled={empty} onClick={() => onStep(-1)} aria-label={`${label}: меньше`}>
        <Icon name="minus" />
      </button>
      <button onClick={() => onStep(1)} aria-label={`${label}: больше`}>
        <Icon name="plus" />
      </button>
    </div>
  </div>
)
