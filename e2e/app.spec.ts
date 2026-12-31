import { expect, test as base, type Page } from '@playwright/test'

const now = new Date('2026-12-30T18:00:00+03:00') // Wednesday
const day = 864e5

const test = base.extend<{ page: Page }>({
  page: async ({ page }, use) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    await page.clock.install({ time: now })
    await use(page)
    expect(errors).toEqual([])
  },
})

const box = (data: unknown) => JSON.stringify({ v: 1, data })
const program = [
  { id: 'a', title: 'Спина и бицепс', days: [2], items: [{ ex: 'lat-pulldown', sets: 2, reps: 10, rest: 90 }, { ex: 'dumbbell-hammer-curl', sets: 1, reps: 12, rest: 60 }, { ex: 'front-plank-on-elbows', sets: 1, reps: 30, rest: 60 }] },
  { id: 'b', title: 'Ноги', days: [0], items: [{ ex: 'barbell-squat', sets: 4, reps: 8, rest: 150 }, { ex: 'machine-leg-press', sets: 3, reps: 12, rest: 120 }, { ex: 'lying-leg-curl', sets: 3, reps: 12, rest: 60 }] },
]
const past = Array.from({ length: 8 }, (_, i) => ({
  id: now.getTime() - (8 - i) * 7 * day,
  title: 'Спина и бицепс',
  seconds: 2400,
  done: [{ ex: 'lat-pulldown', sets: [[50 + 1.25 * i, 10], [50 + 1.25 * i, 9]] }, { ex: 'dumbbell-hammer-curl', sets: [[12, 12]] }],
}))
const seed = (page: Page, history: unknown = past) =>
  page.addInitScript(([p, h]) => {
    if (localStorage.getItem('zhelezno:program')) return
    localStorage.setItem('zhelezno:program', p)
    localStorage.setItem('zhelezno:history', h)
  }, [box(program), box(history)])

/** Takes a screenshot and checks that nothing sticks out. */
async function look(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready)
  await page.clock.runFor(400)
  const wide = await page.evaluate(() =>
    [...document.querySelectorAll('h1,h2,h3,.btn,.hd,.sets>*,.v,main,dialog,.n')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => `${e.className || e.tagName}: ${e.textContent!.slice(0, 40)}`),
  )
  expect(wide, name).toEqual([])
  await page.screenshot({ path: `test-results/look/${test.info().project.name}-${name}.png`, animations: 'disabled' })
}

const button = (page: Page, name: string | RegExp, exact = false) => page.getByRole('button', { name, exact })

test('first launch: program, first workout, record', async ({ page }) => {
  await page.goto('/')
  await look(page, 'start')
  await button(page, /^Фулбоди 3/).tap()
  await look(page, 'preview')
  await button(page, 'Выбрать программу').tap()
  await expect(page.getByRole('heading', { name: 'Фулбоди: жим ногами' })).toBeVisible()
  await look(page, 'today-new')
  await button(page, 'Начать тренировку').tap()
  await look(page, 'train-first')
  await button(page, 'Выбрать вес').tap()
  await expect(page.getByRole('spinbutton', { name: 'Повторы' })).toHaveJSProperty('scrollTop', 11 * 44)
  await look(page, 'wheel')
  await button(page, 'Готово').tap()
  await button(page, 'Вес: больше').tap()
  // Nothing runs until the weight is set and the exercise is started.
  await page.clock.fastForward(180_000)
  await expect(page.getByText('0 мин', { exact: true })).toBeVisible()
  await button(page, 'Начать упражнение').tap()
  await button(page, 'Записать подход').tap()
  await expect(page.getByText('Дальше: 20 кг × 12')).toBeVisible()
  await page.clock.fastForward(121_000)
  await expect(button(page, 'Записать подход')).toBeVisible()
  await button(page, 'Закончить тренировку').tap()
  await button(page, 'Закончить', true).tap()
  await expect(page.getByText('Тренировка записана')).toBeVisible()
  await expect(page.getByText('Новый рекорд')).toHaveCount(0)
  await look(page, 'result-first')
  await button(page, 'Готово').tap()
  await expect(button(page, 'Открыть запись')).toBeVisible()
  await button(page, 'Прогресс').tap()
  await expect(page.getByText('Одна тренировка')).toBeVisible()
  await look(page, 'progress-first')
})

test('first launch: exercises open without a program', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Выбери программу' })).toBeVisible()
  await expect(button(page, 'Собрать свою')).toBeVisible()
  await look(page, '01-start-exercises')
  await button(page, 'Смотреть упражнения').tap()
  await expect(page).toHaveURL(/#\/exercises$/)
  await page.locator('.exs button').first().tap()
  await expect(page).toHaveURL(/#\/exercise\//)
  await page.goBack()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Выбери программу' })).toBeVisible()
  await button(page, 'Собрать свою').tap()
  await expect(page).toHaveURL(/#\/program$/)
})

test('whole workout: rest, reload, personal record, result', async ({ page }) => {
  await seed(page)
  await page.goto('/')
  await button(page, 'Следующая неделя').tap()
  await expect(page.getByRole('heading', { name: 'Ср, 6 января' })).toBeVisible()
  await look(page, 'next-week')
  await button(page, 'Сегодня', true).first().tap()
  await expect(page.getByRole('heading', { name: 'Ср, 30 декабря' })).toBeVisible()
  await look(page, 'today')
  await button(page, 'Начать тренировку').tap()
  await expect(page.getByText('В прошлый раз 58,75 кг × 10')).toBeVisible()
  await button(page, 'Вес: больше').tap()
  await look(page, 'train')
  await button(page, 'Начать упражнение').tap()
  await look(page, 'train-begun')
  await button(page, 'Записать подход').tap()
  await expect(page.getByText('Новый рекорд')).toBeVisible()
  await page.clock.runFor(3000)
  await look(page, 'rest')
  // The next weight can be changed without waiting for the rest to end.
  await button(page, /^Дальше:/).tap()
  await button(page, 'Готово', true).tap()
  // The set just logged can be corrected from the rest screen.
  await button(page, /Записано.*Исправить/).tap()
  await expect(page.getByRole('heading', { name: 'Подход 1' })).toBeVisible()
  await button(page, 'Готово', true).tap()
  // Pause holds the rest too.
  await button(page, 'Пауза').tap()
  const left = await page.getByLabel('Отдых', { exact: true }).textContent()
  await page.clock.fastForward(60_000)
  await expect(page.getByLabel('Отдых', { exact: true })).toHaveText(left!)
  await button(page, 'Продолжить').tap()
  // A reload loses nothing, the rest ends by the clock.
  await page.reload()
  await expect(page.getByLabel('Отдых', { exact: true })).toBeVisible()
  await page.clock.fastForward(78_000)
  await look(page, 'rest-end')
  await page.clock.runFor(12_000)
  await expect(button(page, 'Записать подход')).toBeVisible()
  await button(page, 'Записать подход').tap()
  await expect(page.getByText('Следующее упражнение')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Молотковые сгибания' })).toBeVisible()
  await look(page, 'rest-next')
  await button(page, 'Пропустить').tap()
  await button(page, 'Начать упражнение').tap()
  await button(page, 'Записать подход').tap()
  await button(page, 'Пропустить').tap()
  await look(page, 'train-plank')
  await button(page, 'Упражнения и записанные подходы').tap()
  await look(page, 'train-list')
  // Editing a set through the list.
  await button(page, /Подход 1: 61,25/).tap()
  await button(page, 'Удалить подход').tap()
  await expect(page.getByText('Подход удалён')).toBeVisible()
  await button(page, 'Вернуть').tap()
  await button(page, 'Упражнения и записанные подходы').tap()
  await button(page, /Подход 1: 61,25/).tap()
  await button(page, 'Удалить подход').tap()
  // The plank stays on screen, we go back to the pulldown ourselves.
  await expect(page.getByRole('heading', { name: 'Планка на локтях' })).toBeVisible()
  await button(page, 'Предыдущее упражнение').tap()
  await button(page, 'Предыдущее упражнение').tap()
  await button(page, 'Вес: больше').tap()
  await button(page, 'Записать подход').tap()
  await button(page, 'Пропустить').tap()
  await button(page, 'Записать подход').tap()
  await look(page, 'train-full')
  await page.getByText('Закончить тренировку').tap()
  await expect(page.getByRole('heading', { name: 'Новый рекорд' })).toBeVisible()
  await look(page, 'result')
  // A mistake can still be fixed after the workout.
  await button(page, /Подход 1: 12 кг/).tap()
  await page.getByRole('spinbutton', { name: 'Повторы' }).press('ArrowDown')
  await button(page, 'Готово', true).last().tap()
  await expect(button(page, /Подход 1: 12 кг × 13/)).toBeVisible()
  await button(page, 'Молотковые сгибания: добавить подход').tap()
  await button(page, 'Готово', true).last().tap()
  await button(page, /Подход 2: 12 кг × 13/).tap()
  await button(page, 'Удалить подход').tap()
  await button(page, 'Вернуть').tap()
  await expect(button(page, /Подход 2: 12 кг × 13/)).toBeVisible()
  await button(page, 'Готово').tap()
  await look(page, 'today-done')
  await button(page, 'Прогресс').tap()
  await look(page, 'progress')
  await button(page, /Тяга верхнего блока/).tap()
  await look(page, 'lift')
  await button(page, /^30 декабря/).tap()
  await expect(page.getByRole('heading', { name: 'Подходы' })).toBeVisible()
  await page.goBack()
  await page.goBack()
  await button(page, /30 декабря/).tap()
  await expect(button(page, /Готово|Назад/)).toBeVisible()
  // A minute later the record opens as an old one and can be deleted.
  await page.clock.fastForward(120_000)
  await page.reload()
  await button(page, 'Удалить запись').tap()
  await button(page, 'Удалить', true).tap()
  await expect(page.getByText('Запись удалена')).toBeVisible()
})

test('editing the program', async ({ page }) => {
  await seed(page)
  await page.goto('/#/program')
  await look(page, 'program')
  await button(page, /Спина и бицепс/).tap()
  await look(page, 'editor')
  await page.getByLabel('Название тренировки').fill('Спина <b> "А"')
  await button(page, 'Понедельник').tap()
  await expect(page.getByText('Тренировка «Ноги» снята с этого дня')).toBeVisible()
  await button(page, /Тяга верхнего блока/).tap()
  await button(page, 'Подходы: больше').tap()
  await button(page, 'Ниже').tap()
  await look(page, 'item')
  await button(page, 'Заменить').tap()
  await expect(page.getByLabel('Поиск упражнения')).not.toBeFocused()
  await look(page, 'swap')
  await button(page, /^Подтягивания Широчайшие/).tap()
  await expect(page.locator('.list li').nth(1)).toContainText('Подтягивания')
  await expect(page.locator('.list li').nth(1)).toContainText('3 × 10')
  await button(page, /Планка/).tap()
  await button(page, 'Удалить упражнение').tap()
  await expect(page.locator('.list li')).toHaveCount(2)
  await button(page, 'Вернуть').tap()
  await expect(page.locator('.list li')).toHaveCount(3)
  await button(page, 'Добавить упражнение').tap()
  await page.getByLabel('Поиск упражнения').fill('присед ящ')
  await look(page, 'search')
  await button(page, /Приседания на ящик Ягодицы/).tap()
  await expect(page.locator('.list li')).toHaveCount(4)
  await page.reload()
  await expect(page.getByLabel('Название тренировки')).toHaveValue('Спина <b> "А"')
  await button(page, 'Назад к программе').tap()
  await button(page, 'Добавить тренировку').tap()
  await look(page, 'add-workout')
  await button(page, /Плечи/).tap()
  await button(page, 'Удалить тренировку').tap()
  await button(page, 'Удалить', true).tap()
  await expect(page.locator('.tr')).toHaveCount(2)
  await button(page, 'Выбрать готовую программу').tap()
  await button(page, /^Верх\/низ/).tap()
  await button(page, 'Выбрать программу').tap()
  await expect(page.getByText('4 тренировки в неделю')).toBeVisible()
})

test('3D technique and a rest day', async ({ page }) => {
  await seed(page, [])
  await page.goto('/')
  await button(page, /^Вторник/).tap()
  await expect(page.getByText('День отдыха')).toBeVisible()
  await look(page, 'rest-day')
  await button(page, 'Выбрать тренировку').tap()
  await button(page, /^Ноги/).tap()
  await expect(page.locator('.hero canvas')).toHaveCSS('visibility', 'visible', { timeout: 20_000 })
  await look(page, 'legs')
  // Tapping the thigh names the muscle under the finger.
  const figure = (await page.locator('.hero canvas').boundingBox())!
  await page.mouse.click(figure.x + figure.width * 0.46, figure.y + figure.height * 0.6)
  await expect(page.locator('.what')).toHaveText(/Квадрицепс|Приводящие мышцы/)
  await look(page, 'muscle')
  // A busy machine can be skipped and returned to.
  await button(page, 'Следующее упражнение').tap()
  await expect(page.getByRole('heading', { name: 'Жим ногами' })).toBeVisible()
  await expect(page.locator('.what')).toHaveCount(0)
  await expect(page.locator('.hero canvas')).toHaveCSS('visibility', 'visible', { timeout: 20_000 })
  await look(page, 'leg-press')
  await button(page, 'Предыдущее упражнение').tap()
  await button(page, /^Техника/).tap()
  await expect(page.locator('.stage canvas')).toHaveCSS('visibility', 'visible', { timeout: 20_000 })
  await look(page, 'exercise')
  await button(page, 'Ягодицы').tap()
  await expect(page.locator('.what')).toHaveText('Ягодицы')
  await look(page, 'glutes')
  await button(page, 'Колени заваливаются внутрь').tap()
  await page.clock.runFor(1500)
  await expect(button(page, 'Показать правильно')).toBeInViewport()
  await look(page, 'mistake')
  await button(page, 'Назад', true).tap()
  await expect(button(page, 'Выбрать вес')).toBeVisible()
  await button(page, 'Закончить тренировку').tap()
  await button(page, 'Выйти', true).tap()
  await expect(button(page, 'О приложении')).toHaveCount(0)
})

test('all exercises: search, filters and return to the same place', async ({ page }) => {
  await seed(page)
  await page.goto('/')
  await button(page, 'Упражнения', true).tap()
  await expect(page.getByRole('status')).toHaveText('674 упражнения')
  await look(page, 'exercises')
  await page.getByLabel('Поиск упражнения').fill('жим лежа')
  await look(page, 'exercises-search')
  await page.getByLabel('Поиск упражнения').fill('')
  await button(page, 'Спина', true).tap()
  await page.getByLabel('Инвентарь').selectOption('Cable')
  await page.locator('main').evaluate((e) => (e.scrollTop = 900))
  await page.clock.runFor(200)
  const row = button(page, /Тяга сверху в|Тяга верхнего блока широким/).first()
  await row.tap()
  await expect(page.locator('.stage canvas')).toHaveCSS('visibility', 'visible', { timeout: 20_000 })
  await look(page, 'exercise-new')
  await button(page, 'Назад', true).tap()
  await expect(button(page, 'Спина', true)).toHaveAttribute('aria-pressed', 'true')
  await expect(row).toBeInViewport()
  await button(page, 'Кардио', true).tap()
  await expect(page.getByText('Ничего')).toHaveCount(0)
  await button(page, 'Показать все упражнения').tap()
  await expect(page.getByRole('status')).toHaveText('674 упражнения')
})

test('running in minutes', async ({ page }) => {
  await seed(page)
  await page.goto('/')
  await button(page, /^Понедельник/).tap()
  await button(page, 'Изменить', true).tap()
  await button(page, 'Добавить упражнение').tap()
  await expect(button(page, 'Подходящие')).toHaveAttribute('aria-pressed', 'true')
  await look(page, 'add')
  await page.getByLabel('Поиск упражнения').fill('бег на дорожке')
  await button(page, /Бег на дорожке/).tap()
  await expect(page.getByText('1 × 10 мин')).toBeVisible()
})

test('six sets fit, running in progress is in minutes', async ({ page }) => {
  await seed(page, [
    ...past,
    { id: now.getTime() - 3 * day, title: 'Бег', seconds: 1900, done: [{ ex: 'treadmill-run', sets: [[0, 1800]] }] },
  ])
  await page.goto('/#/progress')
  await expect(button(page, /Бег на дорожке/)).toContainText('30:00')
  await page.goto('/#/program/b')
  await button(page, /Приседания со штангой/).tap()
  await button(page, 'Подходы: больше').tap()
  await button(page, 'Подходы: больше').tap()
  await button(page, 'Готово').tap()
  await page.goto('/')
  await button(page, /^Понедельник/).tap()
  await button(page, 'Начать сегодня').tap()
  await button(page, 'Выбрать вес').tap()
  await page.getByRole('spinbutton', { name: 'Вес, кг' }).evaluate((e) => (e.scrollTop = [...e.children].findIndex((c) => c.textContent === '102,5') * 44))
  await page.clock.runFor(300)
  await button(page, 'Готово').tap()
  await button(page, 'Начать упражнение').tap()
  for (let k = 0; k < 5; k++) {
    await button(page, 'Записать подход').tap()
    await button(page, 'Пропустить').tap()
  }
  await expect(button(page, /Подход 5: 102,5 кг × 8/)).toBeVisible()
  await expect(page.getByText('Подход 6 из 6')).toBeVisible()
  await look(page, 'six-sets')
})

test('plank with a timer', async ({ page }) => {
  await seed(page, [])
  await page.goto('/')
  await button(page, 'Начать тренировку').tap()
  await button(page, 'Следующее упражнение').tap()
  await button(page, 'Следующее упражнение').tap()
  await look(page, 'plank')
  await button(page, 'Запустить').tap()
  await expect(page.getByText('Приготовься')).toBeVisible()
  await page.clock.runFor(12_000)
  await look(page, 'plank-hold')
  // A reload keeps the countdown.
  await page.reload()
  await expect(page.getByLabel('Осталось')).toBeVisible()
  await button(page, 'Остановить').tap()
  await expect(button(page, /^Время: 0:(0[789]|10)/)).toBeVisible()
  await button(page, /^Время: 0:/).tap()
  await expect(page.getByRole('spinbutton', { name: 'Секунды' })).toHaveAttribute('aria-valuenow', /^([789]|10)$/)
  await button(page, 'Готово').tap()
  // The next try is for the planned time again.
  await look(page, 'plank-stopped')
  await button(page, 'Заново').tap()
  await page.clock.runFor(30_000)
  await expect(page.getByLabel('Осталось')).toBeVisible()
  await page.clock.runFor(8000)
  await expect(page.getByLabel('Отдых', { exact: true })).toBeVisible()
  await button(page, 'Упражнения и записанные подходы').tap()
  await expect(button(page, /Подход 1: 30 с/)).toBeVisible()
})

test('an exercise from the library gets into a workout', async ({ page }) => {
  await seed(page)
  await page.goto('/#/exercise/barbell-curl')
  await button(page, 'Добавить в тренировку').tap()
  await look(page, 'add-to')
  await button(page, /^Спина и бицепс/).tap()
  await expect(page.getByText('Добавлено: Спина и бицепс')).toBeVisible()
  await button(page, 'Добавить в тренировку').tap()
  await expect(button(page, /^Спина и бицепс/)).toBeDisabled()
  await button(page, 'Закрыть').tap()
  await page.goto('/#/program/a')
  await expect(page.locator('.list li')).toHaveCount(4)
  await expect(page.locator('.list li').last()).toContainText('Подъём штанги на бицепс')
  await page.goto('/#/')
  await button(page, 'Начать тренировку').tap()
  await page.goto('/#/exercise/crunches')
  await button(page, 'Добавить в тренировку').tap()
  await button(page, /Идёт сейчас/).tap()
  await page.goto('/#/train')
  await button(page, 'Упражнения и записанные подходы').tap()
  await expect(page.getByRole('heading', { name: 'Скручивания' })).toBeVisible()
})

test('turning the figure never scrolls the page', async ({ page }) => {
  await seed(page)
  await page.goto('/#/exercise/barbell-squat')
  await expect(page.locator('.stage canvas')).toHaveCSS('visibility', 'visible', { timeout: 20_000 })
  await button(page, 'Колени заваливаются внутрь').tap()
  await page.clock.runFor(1500)
  const main = page.locator('main')
  await main.evaluate((e) => {
    e.scrollTop = 0
    e.addEventListener('pointercancel', () => (e.dataset.lost = 'yes'))
  })
  const touch = await page.context().newCDPSession(page)
  const drag = async (x: number, y: number, dx: number, dy: number) => {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    for (let i = 1; i <= 10; i++) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / 10, y: y + (dy * i) / 10 }] })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForTimeout(200)
  }
  const top = () => main.evaluate((e) => e.scrollTop)
  const stage = (await page.locator('.stage').boundingBox())!
  const good = (await button(page, 'Показать правильно').boundingBox())!
  const middle = [stage.x + stage.width / 2, stage.y + stage.height * 0.6]
  for (const [x, y] of [middle, [stage.x + 4, stage.y + stage.height * 0.6], [good.x + good.width / 2, good.y + good.height / 2]]) {
    await drag(x, y, 0, -120)
    expect(await top()).toBe(0)
    await drag(x, y, 60, -120)
    expect(await top()).toBe(0)
  }
  expect(await main.getAttribute('data-lost')).toBeNull()
  // The text below still scrolls.
  await drag(middle[0], stage.y + stage.height + 40, 0, -150)
  expect(await top()).toBeGreaterThan(50)
})

test('a double tap does nothing extra', async ({ page }) => {
  await seed(page)
  await page.goto('/')
  await button(page, 'Начать тренировку').tap()
  const main = page.locator('.btn.arm, .arm .btn').last()
  const twice = async () => {
    await page.waitForTimeout(700)
    const place = (await main.boundingBox())!
    const [x, y] = [place.x + place.width / 2, place.y + place.height / 2]
    await page.touchscreen.tap(x, y)
    await page.waitForTimeout(120)
    await page.touchscreen.tap(x, y)
  }
  await twice()
  await expect(button(page, 'Записать подход')).toBeVisible()
  await twice()
  await expect(page.getByText('Отдых перед подходом 2')).toBeVisible()
  await twice()
  await expect(page.getByText('Подход 2 из 2')).toBeVisible()
})

test('a forgotten workout asks what to do', async ({ page }) => {
  await seed(page)
  await page.goto('/')
  await button(page, 'Начать тренировку').tap()
  await button(page, 'Начать упражнение').tap()
  await button(page, 'Записать подход').tap()
  await page.clock.setSystemTime(new Date(now.getTime() + day))
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Закончить прошлую тренировку?' })).toBeVisible()
  await look(page, 'forgotten')
  await button(page, 'Закончить', true).tap()
  await expect(page.getByText('Среда, 30 декабря')).toBeVisible()
  await button(page, 'Назад', true).tap()
  // The Today screen moves on to a new day by itself.
  await page.clock.setSystemTime(new Date(now.getTime() + 2 * day))
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(page.getByRole('heading', { name: 'Пт, 1 января' })).toBeVisible()
})

/** Telegram's own script talking to a pretend Telegram app, so the real protocol is exercised. */
async function insideTelegram(page: Page, cloud: Record<string, string>, id = 7) {
  await page.exposeFunction('cloudCall', (method: string, params: { key?: string; value?: string; keys?: string[] }) => {
    if (method === 'getStorageKeys') return Object.keys(cloud)
    if (method === 'getStorageValues') return Object.fromEntries(params.keys!.map((key) => [key, cloud[key] ?? '']))
    if (method === 'saveStorageValue') cloud[params.key!] = params.value!
    if (method === 'deleteStorageValues') params.keys!.forEach((key) => delete cloud[key])
    return true
  })
  await page.addInitScript(() => {
    const w = window as any
    w.sent = []
    w.TelegramWebviewProxy = {
      postEvent: async (type: string, text: string) => {
        const data = JSON.parse(text || '{}')
        w.sent.push([type, data])
        if (type !== 'web_app_invoke_custom_method') return
        const result = await w.cloudCall(data.method, data.params)
        w.Telegram.WebView.receiveEvent('custom_method_invoked', { req_id: data.req_id, result })
      },
    }
  })
  const launch = new URLSearchParams({ tgWebAppData: new URLSearchParams({ user: JSON.stringify({ id }), hash: 'x' }).toString(), tgWebAppVersion: '9.0', tgWebAppPlatform: 'ios' })
  return `/#${launch}`
}
const sent = (page: Page, type: string) => page.evaluate((t) => (window as any).sent.filter(([name]: [string]) => name === t).map(([, data]: [string, unknown]) => data), type)
const pressBack = (page: Page) => page.evaluate(() => (window as any).Telegram.WebView.receiveEvent('back_button_pressed', {}))

test('inside Telegram: back button, haptics, cloud copy', async ({ page }) => {
  const cloud: Record<string, string> = {}
  await page.goto(await insideTelegram(page, cloud))
  await button(page, /^Фулбоди 3/).tap()
  await button(page, 'Выбрать программу').tap()
  await page.clock.runFor(1500)
  await expect.poll(() => Object.keys(cloud)).toContain('program')
  expect(await sent(page, 'web_app_setup_swipe_behavior')).toEqual([{ allow_vertical_swipe: false }])
  expect(await page.evaluate(() => Object.keys(localStorage))).toContain('zhelezno:7:program')

  await button(page, 'Начать тренировку').tap()
  await button(page, 'Вес: больше').tap()
  await button(page, 'Начать упражнение').tap()
  await button(page, 'Записать подход').tap()
  expect(await sent(page, 'web_app_trigger_haptic_feedback')).toEqual([{ type: 'impact', impact_style: 'medium' }])
  await button(page, 'Упражнения и записанные подходы').tap()
  await pressBack(page)
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await expect(page.getByLabel('Отдых', { exact: true })).toBeVisible()
  await button(page, /^Техника/).tap()
  await expect(button(page, 'Назад', true)).toHaveCount(0)
  await look(page, 'telegram-exercise')
  await pressBack(page)
  await expect(page.getByLabel('Отдых', { exact: true })).toBeVisible()
  await button(page, 'Закончить тренировку').first().tap()
  await button(page, 'Закончить', true).tap()
  await expect(page.getByText('Тренировка записана')).toBeVisible()
  await page.clock.runFor(1500)
  await expect.poll(() => Object.keys(cloud).filter((key) => key.startsWith('h_')).length).toBe(1)
  // A reload has no launch data in the address and must still find the same account.
  await page.reload()
  await expect(page.getByText('Тренировка записана')).toBeVisible()
})

test('inside Telegram: a new phone gets the saved data', async ({ page }) => {
  const record = past.at(-1)!
  const cloud = { program: `1~${JSON.stringify(program)}`, [`h_${record.id}`]: `1~${JSON.stringify(record)}`, h_1: '1~{"from":"the future"}' }
  await page.goto(await insideTelegram(page, cloud))
  await expect(page.getByRole('heading', { name: 'Спина и бицепс' })).toBeVisible()
  await expect(page.getByText('58,75')).toBeVisible()
  expect(cloud.h_1).toBeTruthy()
})

test('inside Telegram: changes from another device arrive, a broken copy is repaired', async ({ page }) => {
  const cloud: Record<string, string> = { program: `1~${JSON.stringify(program)}` }
  await page.goto(await insideTelegram(page, cloud))
  await expect(page.getByRole('heading', { name: 'Спина и бицепс' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('zhelezno:7:synced'))).toBeTruthy()
  cloud.program = cloud.program.replace('Спина и бицепс', 'Спина')
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(page.getByRole('heading', { name: 'Спина', exact: true })).toBeVisible()
  const good = cloud.program
  cloud.program = good.slice(0, 90)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect.poll(async () => (await page.clock.runFor(1000), cloud.program)).toBe(good)
})

test('muscle map: a tap finds exercises, progress shows the week', async ({ page }) => {
  const id = now.getTime() - day
  await seed(page, [...past, { id, title: 'Грудь', seconds: 2400, done: [{ ex: 'barbell-bench-press', sets: Array.from({ length: 8 }, () => [60, 8]) }, { ex: 'barbell-squat', sets: [[80, 5], [80, 5]] }] }])
  await page.goto('/')
  await button(page, 'Упражнения', true).tap()
  const canvas = page.locator('.map canvas')
  await expect(canvas).toHaveCSS('visibility', 'visible', { timeout: 20_000 })
  await page.clock.runFor(1000)
  await look(page, 'map')
  const tap = async (x: number, y: number) => {
    const box = (await canvas.boundingBox())!
    await page.touchscreen.tap(box.x + box.width / 2 + x * box.height, box.y + y * box.height)
    await page.clock.runFor(600)
  }
  await tap(0.05, 0.27)
  await expect(page.locator('.map .what')).toHaveText('Грудь')
  await expect(button(page, 'Грудь', true)).toHaveAttribute('aria-pressed', 'true')
  await look(page, 'map-chest')
  await tap(0.05, 0.27)
  await expect(page.getByRole('status')).toHaveText('674 упражнения')
  // The back group turns the body, a tap there picks one muscle of the group.
  await button(page, 'Спина', true).tap()
  await page.clock.runFor(1000)
  await look(page, 'map-back')
  await tap(0.065, 0.385)
  await expect(page.locator('.map .what')).toHaveText('Широчайшие')
  await look(page, 'map-lats')
  // Up and down scrolls the list, sideways turns the body.
  const main = page.locator('main')
  const box = (await canvas.boundingBox())!
  const touch = await page.context().newCDPSession(page)
  const drag = async (dx: number, dy: number) => {
    const [x, y] = [box.x + box.width / 2, box.y + box.height * 0.8]
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    for (let i = 1; i <= 10; i++) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / 10, y: y + (dy * i) / 10 }] })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.clock.runFor(300)
  }
  await drag(90, 0)
  expect(await main.evaluate((e) => e.scrollTop)).toBe(0)
  await look(page, 'map-turned')
  await drag(0, -120)
  expect(await main.evaluate((e) => e.scrollTop)).toBeGreaterThan(50)

  await button(page, 'Прогресс', true).tap()
  await expect(canvas).toHaveCSS('visibility', 'visible', { timeout: 20_000 })
  await canvas.scrollIntoViewIfNeeded()
  await main.evaluate((e) => e.scrollBy(0, 160))
  await page.clock.runFor(1000)
  const row = (name: string) => page.locator('.load dl div').filter({ hasText: name }).locator('dd')
  await expect(row('Грудь')).toHaveText('8 подходов')
  await expect(row('Ноги')).toHaveText('2 подхода')
  await expect(row('Руки')).toHaveText('косвенно')
  await expect(row('Пресс')).toHaveText('отдых')
  await look(page, 'load')
  await tap(0.05, 0.27)
  await expect(page.getByRole('status')).toHaveText('Грудь: 8 подходов')
  await button(page, 'Повернуть другой стороной').tap()
  await page.clock.runFor(1000)
  await look(page, 'load-back')
  await button(page, 'Нагрузка: прошлая неделя').tap()
  await expect(row('Спина')).toHaveText('2 подхода')
  await expect(row('Грудь')).toHaveText('отдых')
})

test('advice on the weight', async ({ page }) => {
  const lat = (reps: number[]) => [{ id: now.getTime() - 7 * day, title: 'Спина', seconds: 2400, done: [{ ex: 'lat-pulldown', sets: reps.map((n) => [60, n]) }, { ex: 'dumbbell-hammer-curl', sets: [[8, 12]] }] }]
  await seed(page, lat([10, 10]))
  await page.goto('/')
  await button(page, 'Начать тренировку').tap()
  await look(page, 'advice-more')
  const picture = async () => (await page.locator('.hero').boundingBox())!.height
  const before = await picture()
  await button(page, /^Поставить/).tap()
  await expect(page.getByText('Вес больше, чем в прошлый раз')).toBeVisible()
  expect(await picture()).toBe(before)
  await look(page, 'advice-taken')
  await button(page, 'Следующее упражнение').tap()
  await expect(page.getByText('Дойди до 14 повторов с 8 кг')).toBeVisible()
  await look(page, 'advice-reps')
  await page.evaluate((h) => {
    localStorage.setItem('zhelezno:history', h)
    localStorage.removeItem('zhelezno:session')
  }, box(lat([10, 7])))
  await page.goto('/')
  await page.reload()
  await button(page, 'Начать тренировку').tap()
  await expect(page.getByText('Добери по 10 повторов с 60 кг')).toBeVisible()
  await look(page, 'advice-same')
})

test('the female figure is shown everywhere and remembered', async ({ page }) => {
  const clips: string[] = []
  page.on('request', (r) => r.url().includes('/clips/') && clips.push(r.url().split('/clips/')[1]))
  await seed(page)
  await page.goto('/')
  await button(page, 'Упражнения', true).tap()
  const canvas = page.locator('canvas')
  await expect(canvas).toHaveCSS('visibility', 'visible', { timeout: 20_000 })
  await expect(button(page, 'Мужчина')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Женщина').tap()
  await expect.poll(() => clips.at(-1)).toBe('body-female.bin')
  await expect(canvas).toHaveCSS('visibility', 'visible', { timeout: 20_000 })
  await page.clock.runFor(1000)
  await expect(page.locator('.tile img').first()).toHaveAttribute('src', /posters\/female\//)
  await look(page, 'female-map')
  const box = (await page.locator('.map canvas').boundingBox())!
  await page.touchscreen.tap(box.x + box.width / 2 + 0.05 * box.height, box.y + 0.27 * box.height)
  await expect(page.locator('.map .what')).toHaveText('Грудь')
  await page.reload()
  await expect(button(page, 'Женщина')).toHaveAttribute('aria-pressed', 'true')
  await page.goto('/#/exercise/barbell-squat')
  await expect.poll(() => clips.at(-1)).toBe('barbell-squat-female.bin')
  await expect(canvas).toHaveCSS('visibility', 'visible', { timeout: 20_000 })
  await page.clock.runFor(1000)
  await look(page, 'female-squat')
  await page.goto('/#/exercise/windshield-wipers')
  await expect.poll(() => clips.at(-1)).toBe('windshield-wipers-male.bin')
  expect(clips.filter((name) => name.endsWith('-male.bin'))).toEqual(['body-male.bin', 'windshield-wipers-male.bin'])
})

test('plates and warm-up under the weight', async ({ page }) => {
  const legs = [{ ...program[1], days: [2] }]
  await page.addInitScript((p) => localStorage.getItem('zhelezno:program') || localStorage.setItem('zhelezno:program', p), box(legs))
  await page.addInitScript((h) => localStorage.setItem('zhelezno:history', h), box([{ id: now.getTime() - 7 * day, title: 'Ноги', seconds: 2400, done: [{ ex: 'barbell-squat', sets: [[80, 8], [80, 8], [80, 8], [80, 7]] }] }]))
  await page.goto('/')
  await button(page, 'Начать тренировку').tap()
  await page.locator('.v').first().tap()
  await expect(page.locator('.disks b')).toHaveText(['20', '10'])
  await expect(page.locator('.warm li')).toHaveText([/20 кг × 10\s*пустой гриф/, /40 кг × 8\s*по 10/, /60 кг × 5\s*по 20/])
  await look(page, 'plates')
  const wheel = page.getByRole('spinbutton', { name: 'Вес, кг' })
  const height = (await page.locator('.wheels').boundingBox())!.y
  await wheel.press('ArrowDown')
  await expect(page.getByText('не хватает 1 кг')).toBeVisible()
  await wheel.evaluate((e) => (e.scrollTop = [...e.children].findIndex((c) => c.textContent === '85') * 44))
  await expect(page.locator('.disks b')).toHaveText(['20', '10', '2,5'])
  expect((await page.locator('.wheels').boundingBox())!.y).toBe(height)
  await button(page, '15', true).tap()
  await expect(page.locator('.disks b')).toHaveText(['20', '15'])
  await button(page, 'Готово').tap()
  await button(page, 'Начать упражнение').tap()
  await button(page, 'Записать подход').tap()
  await page.clock.fastForward(151_000)
  await page.locator('.v').first().tap()
  // The bar is remembered, the warm-up is over.
  await expect(page.locator('.disks b')).toHaveText(['20', '15'])
  await expect(page.locator('.warm')).toHaveCount(0)
  await look(page, 'plates-later')
})

test('favourites: a heart, the list and the cloud copy', async ({ page }) => {
  const cloud: Record<string, string> = {}
  await page.goto(await insideTelegram(page, cloud))
  await page.evaluate(() => (location.hash = '#/exercises'))
  await button(page, 'Избранное', true).tap()
  await expect(page.getByText('Открой упражнение и нажми на сердечко')).toBeVisible()
  await look(page, 'likes-empty')
  await page.evaluate(() => (location.hash = '#/exercise/barbell-bench-press'))
  await button(page, 'В избранное').tap()
  await expect(button(page, 'В избранное')).toHaveAttribute('aria-pressed', 'true')
  await look(page, 'like')
  await page.clock.runFor(1500)
  await expect.poll(() => cloud.likes).toBe('1~["barbell-bench-press"]')
  await page.evaluate(() => (location.hash = '#/exercises'))
  await expect(page.locator('.exs h3')).toHaveText(['Жим лёжа'])
  await look(page, 'likes')
})
