// Answers /start and passes questions from /support to the owner and back.
import { DurableObject } from 'cloudflare:workers'

const WELCOME = `Здесь можно посмотреть в 3D, как правильно делать упражнения в зале.

Открой «Упражнения» и найди нужное. Модель можно крутить и приближать, видно, какие мышцы работают и как выглядят частые ошибки.

Тут же можно вести тренировки: готовые программы или своя, запись весов и повторов, таймер отдыха.

Бесплатно и без рекламы.`

const ASK = `Напиши, что случилось или чего не хватает. Одним сообщением, можно со скриншотом. Отвечу здесь же.

Передумал? Нажми /cancel`
const SENT = 'Отправлено, отвечу здесь. Захочешь что-то добавить, снова нажми /support'
const DAY = 864e5

export default {
  async fetch(request, env) {
    if (request.method !== 'POST' || new URL(request.url).pathname !== '/telegram') return new Response('Not found', { status: 404 })
    // Only Telegram knows the secret.
    if (!env.WEBHOOK_SECRET || request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.WEBHOOK_SECRET) return new Response('Forbidden', { status: 403 })
    const update = await request.json()
    try {
      await env.BOT.get(env.BOT.idFromName('main')).handle(update, new URL(request.url).origin)
    } catch (error) {
      console.error(error.message)
    }
    // Anything but 200 makes Telegram repeat the message.
    return new Response('ok')
  },
}

export class Bot extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS waiting (chat INTEGER PRIMARY KEY);
      CREATE TABLE IF NOT EXISTS links (chat INTEGER, message INTEGER, to_chat INTEGER, to_message INTEGER, time INTEGER, PRIMARY KEY (chat, message));
      CREATE TABLE IF NOT EXISTS sent (chat INTEGER, time INTEGER);
      CREATE TABLE IF NOT EXISTS starts (source TEXT, day TEXT, count INTEGER, PRIMARY KEY (source, day));`)
  }

  async call(method, fields) {
    const response = await fetch(`${this.env.BOT_API ?? 'https://api.telegram.org'}/bot${this.env.BOT_TOKEN}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fields),
    })
    const answer = await response.json()
    if (!answer.ok) throw new Error(`${method}: ${answer.description}`)
    return answer.result
  }

  say(chat_id, text, more) {
    return this.call('sendMessage', { chat_id, text, link_preview_options: { is_disabled: true }, ...more })
  }

  async handle({ message, callback_query: tap }, origin) {
    if (tap) {
      await this.call('answerCallbackQuery', { callback_query_id: tap.id })
      if (tap.data === 'support' && tap.message?.chat.type === 'private') await this.ask(tap.message.chat.id)
      return
    }
    if (message?.chat.type !== 'private') return
    const chat = message.chat.id
    const [, command, rest = ''] = message.text?.match(/^\/(\w+)(?:@\w+)?(?:\s+(.*))?$/s) ?? []
    if (command) this.sql.exec('DELETE FROM waiting WHERE chat = ?', chat)
    if (command === 'start') return this.welcome(chat, rest, origin)
    if (command === 'support') return this.ask(chat)
    if (command === 'cancel') return this.say(chat, 'Хорошо, ничего не отправляю.')
    if (command === 'stats' && this.isOwner(chat)) return this.stats(chat)
    if (command) return this.say(chat, 'Такой команды нет. Задать вопрос: /support')

    const link = message.reply_to_message && this.sql.exec('SELECT to_chat, to_message FROM links WHERE chat = ? AND message = ?', chat, message.reply_to_message.message_id).toArray()[0]
    if (this.isOwner(chat) && link) return this.answer(message, link)
    if (link || this.sql.exec('SELECT 1 FROM waiting WHERE chat = ?', chat).toArray().length) return this.question(message)
    return this.say(chat, this.isOwner(chat) ? 'Чтобы ответить человеку, ответь на его сообщение.' : 'Чтобы задать вопрос, нажми /support')
  }

  isOwner(chat) {
    return String(chat) === this.env.OWNER_ID
  }

  async welcome(chat, payload, origin) {
    // t.me/<bot>?start=threads counts as "threads".
    let source = /^[\w-]{1,32}$/.test(payload) ? payload.toLowerCase() : payload ? 'other' : 'direct'
    const known = this.sql.exec('SELECT DISTINCT source FROM starts').toArray().map((r) => r.source)
    if (known.length >= 50 && !known.includes(source)) source = 'other'
    this.sql.exec('INSERT INTO starts VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET count = count + 1', source, new Date().toISOString().slice(0, 10))
    const { APP_URL, CHANNEL_URL } = this.env
    const reply_markup = {
      inline_keyboard: [
        [{ text: 'Открыть Железно', web_app: { url: APP_URL } }],
        [{ text: 'Канал автора', url: CHANNEL_URL }, { text: 'Задать вопрос', callback_data: 'support' }],
      ],
    }
    // Telegram remembers a file by its address: raise the number after changing the video.
    const animation = `${origin}/welcome.mp4?v=2`
    const message = { chat_id: chat, caption: WELCOME, reply_markup }
    try {
      await this.call('sendAnimation', { ...message, animation })
    } catch (error) {
      console.error(error.message)
      await this.say(chat, WELCOME, { reply_markup })
    }
  }

  async ask(chat) {
    this.sql.exec('INSERT OR IGNORE INTO waiting VALUES (?)', chat)
    await this.say(chat, ASK)
  }

  /** From a person to the owner. */
  async question(message) {
    const chat = message.chat.id
    const owner = Number(this.env.OWNER_ID)
    const now = Date.now()
    this.sql.exec('DELETE FROM sent WHERE time < ?', now - DAY / 24)
    if (this.sql.exec('SELECT COUNT(*) AS n FROM sent WHERE chat = ?', chat).one().n >= 10) return this.say(chat, 'Слишком много сообщений. Попробуй через час.')
    this.sql.exec('INSERT INTO sent VALUES (?, ?)', chat, now)
    this.sql.exec('DELETE FROM waiting WHERE chat = ?', chat)
    const { first_name, last_name, username } = message.from
    const name = [first_name, last_name].filter(Boolean).join(' ') + (username ? ` (@${username})` : '')
    try {
      const head = await this.say(owner, `Вопрос от ${name}. Чтобы ответить, ответь на сообщение ниже.`)
      const copy = await this.call('copyMessage', { chat_id: owner, from_chat_id: chat, message_id: message.message_id })
      this.link(owner, head.message_id, chat, message.message_id)
      this.link(owner, copy.message_id, chat, message.message_id)
    } catch (error) {
      console.error(error.message)
      this.sql.exec('INSERT OR IGNORE INTO waiting VALUES (?)', chat)
      return this.say(chat, 'Не получилось отправить. Попробуй ещё раз.')
    }
    await this.say(chat, SENT)
  }

  /** From the owner to a person. */
  async answer(message, { to_chat, to_message }) {
    const owner = message.chat.id
    let copy
    try {
      copy = await this.call('copyMessage', { chat_id: to_chat, from_chat_id: owner, message_id: message.message_id, reply_parameters: { message_id: to_message, allow_sending_without_reply: true } })
    } catch (error) {
      console.error(error.message)
      return this.say(owner, 'Не доставлено. Возможно, человек заблокировал бота.')
    }
    this.link(to_chat, copy.message_id, owner, message.message_id)
    await this.say(owner, 'Ответ отправлен.')
  }

  link(chat, message, to_chat, to_message) {
    const now = Date.now()
    this.sql.exec('DELETE FROM links WHERE time < ?', now - 90 * DAY)
    this.sql.exec('INSERT OR REPLACE INTO links VALUES (?, ?, ?, ?, ?)', chat, message, to_chat, to_message, now)
  }

  async stats(chat) {
    const week = new Date(Date.now() - 6 * DAY).toISOString().slice(0, 10)
    const rows = this.sql.exec('SELECT source, SUM(count) AS total, SUM(CASE WHEN day >= ? THEN count ELSE 0 END) AS week FROM starts GROUP BY source ORDER BY total DESC', week).toArray()
    const lines = rows.map((r) => `${{ direct: 'без метки', other: 'другие метки' }[r.source] ?? r.source}: ${r.total}, за 7 дней ${r.week}`)
    await this.say(chat, ['Нажатия «Старт»:', ...(lines.length ? lines : ['пока нет'])].join('\n'))
  }
}
