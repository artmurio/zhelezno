// Calls to the Telegram Bot API with the token from the macOS Keychain.
import { execFileSync } from 'node:child_process'

export let token
try {
  token = execFileSync('security', ['find-generic-password', '-s', 'zhelezno-bot', '-w'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
} catch {
  console.error('No token in the Keychain. Save it first:\n  security add-generic-password -U -a bot -s zhelezno-bot -w')
  process.exit(1)
}

export async function call(method, fields = {}, file) {
  const form = new FormData()
  for (const [key, value] of Object.entries(fields)) form.set(key, typeof value === 'string' ? value : JSON.stringify(value))
  if (file) form.set('file', new Blob([file], { type: 'image/jpeg' }), 'picture.jpg')
  let response
  try {
    // Telegram rejects an empty form, so a call without fields goes without a body.
    const body = [...form.keys()].length ? form : undefined
    response = await fetch(`${process.env.BOT_API ?? 'https://api.telegram.org'}/bot${token}/${method}`, { method: 'POST', body })
  } catch {
    // The original error may contain the address with the token.
    throw new Error(`${method}: no connection to Telegram`)
  }
  const answer = await response.json().catch(() => ({ description: `unexpected answer ${response.status}` }))
  if (!answer.ok) throw new Error(`${method}: ${answer.description}${response.status === 401 ? '. Check the token in the Keychain' : ''}`)
  return answer.result
}
