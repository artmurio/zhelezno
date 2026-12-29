// Puts the texts from bot/about.md, the menu button and the picture into the Telegram bot.
//   node scripts/bot.mjs [picture.jpg]
// The token is read from the macOS Keychain and is never printed. Save it once, the command asks for it:
//   security add-generic-password -U -a bot -s zhelezno-bot -w
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { call } from './telegram.mjs'

const url = 'https://artmurio.github.io/zhelezno/'
const root = resolve(import.meta.dirname, '..')
const about = readFileSync(join(root, 'bot/about.md'), 'utf8')

/** Text of a section without the first `skip` paragraphs, which are notes for us. */
function section(title, skip, limit) {
  const body = about.split(`\n## ${title}\n`)[1]?.split('\n## ')[0]
  const text = body?.trim().split('\n\n').slice(skip).join('\n\n')
  if (!text) throw new Error(`No text in "${title}"`)
  if (text.length > limit) throw new Error(`"${title}" is ${text.length} characters, the limit is ${limit}`)
  return text
}
const name = section('Name', 0, 64)
const description = section('Description', 1, 512)
const short = section('About', 1, 120)
const button = section('Menu button', 0, 64)
const picture = process.argv[2] && readFileSync(process.argv[2])

try {
  const me = await call('getMe')
  console.log(`Bot: @${me.username}`)
  // Telegram limits how often the name can change.
  if ((await call('getMyName')).name !== name) await call('setMyName', { name })
  console.log('Name: done')
  await call('setMyDescription', { description })
  console.log('Description: done')
  await call('setMyShortDescription', { short_description: short })
  console.log('About: done')
  await call('setChatMenuButton', { menu_button: { type: 'web_app', text: button, web_app: { url } } })
  console.log('Menu button: done')
  if (picture) {
    await call('setMyProfilePhoto', { photo: { type: 'static', photo: 'attach://file' } }, picture)
    console.log('Picture: done')
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
