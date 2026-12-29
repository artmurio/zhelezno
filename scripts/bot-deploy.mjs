// Puts the bot from bot/worker.js on Cloudflare and connects it to Telegram.
//   node scripts/bot-deploy.mjs
// The first run opens the browser to sign in to Cloudflare and asks who the owner is.
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { call, token } from './telegram.mjs'

const bot = resolve(import.meta.dirname, '../bot')
const ownerFile = join(bot, 'owner.local')

function wrangler(args, { input, env } = {}) {
  const run = spawnSync('npx', ['--yes', 'wrangler@4.177.0', ...args], { cwd: bot, input, stdio: [input ? 'pipe' : 'inherit', 'inherit', 'inherit'], env: { ...process.env, ...env } })
  if (run.status !== 0) throw new Error(`Cloudflare: "${args.join(' ')}" did not finish`)
}

async function findOwner(username) {
  await call('deleteWebhook')
  const input = createInterface({ input: process.stdin, output: process.stdout })
  try {
    for (;;) {
      await input.question(`\nОткрой t.me/${username} со своего аккаунта, отправь боту /start и нажми здесь Enter `)
      const updates = await call('getUpdates', { offset: -20, allowed_updates: ['message'] })
      const people = new Map(updates.filter((u) => u.message?.chat.type === 'private').map((u) => [u.message.from.id, u.message.from]))
      for (const { id, first_name, username: name } of [...people.values()].reverse()) {
        const yes = await input.question(`Вопросы будут приходить сюда: ${first_name}${name ? ` (@${name})` : ''}. Это ты? [y/n] `)
        if (/^(y|yes|д|да)$/i.test(yes.trim())) return String(id)
      }
      console.log('Твоего сообщения пока нет, попробуем ещё раз.')
    }
  } finally {
    input.close()
  }
}

const temp = mkdtempSync(join(tmpdir(), 'zhelezno-bot-'))
try {
  const me = await call('getMe')
  if (!existsSync(ownerFile)) writeFileSync(ownerFile, await findOwner(me.username), { mode: 0o600 })
  const output = join(temp, 'deploy.ndjson')
  wrangler(['deploy'], { env: { WRANGLER_OUTPUT_FILE_PATH: output } })
  const address = readFileSync(output, 'utf8').trim().split('\n').map((line) => JSON.parse(line)).find((e) => e.type === 'deploy')?.targets?.find((t) => t.includes('.workers.dev'))
  if (!address) throw new Error('Cloudflare gave no address of the bot')
  const url = new URL(address.startsWith('http') ? address : `https://${address}`).origin
  const secret = randomBytes(32).toString('hex')
  wrangler(['secret', 'bulk'], { input: JSON.stringify({ BOT_TOKEN: token, WEBHOOK_SECRET: secret, OWNER_ID: readFileSync(ownerFile, 'utf8').trim() }) })
  await call('setWebhook', { url: `${url}/telegram`, secret_token: secret, allowed_updates: ['message', 'callback_query'], drop_pending_updates: 'true' })
  await call('setMyCommands', { commands: [{ command: 'start', description: 'Что тут есть' }, { command: 'support', description: 'Задать вопрос' }] })
  console.log(`\nГотово. Отправь /start боту @${me.username}`)
} catch (error) {
  console.error(`\n${error.message}`)
  process.exitCode = 1
} finally {
  rmSync(temp, { recursive: true, force: true })
}
