// Makes a picture for every exercise that does not have one yet.
//   npm run posters   (needs cwebp)
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'

const root = resolve(import.meta.dirname, '..')
mkdirSync(join(root, 'public/posters/female'), { recursive: true })
const file = (id, sex) => join(root, `public/posters/${sex === 'female' ? 'female/' : ''}${id}.webp`)
const jobs = JSON.parse(readFileSync(join(root, 'src/data/catalog.json'), 'utf8')).concat({ id: 'body', muscles: [] })
  .flatMap((e) => (e.maleOnly ? ['male'] : ['male', 'female']).map((sex) => ({ ...e, sex })))
  .filter((e) => !existsSync(file(e.id, e.sex)))
const count = jobs.length
const server = await (await createServer({ root, server: { port: 5199 } })).listen()
const browser = await chromium.launch({ channel: 'chrome' })
const temp = mkdtempSync(join(tmpdir(), 'posters-'))

async function work() {
  const page = await browser.newPage({ deviceScaleFactor: 2 })
  await page.goto(`${server.resolvedUrls.local[0]}#/about`)
  await page.evaluate(async () => {
    const { ExercisePlayer } = await import('/src/player/index.ts')
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'width:320px;height:320px;position:fixed;top:0;left:0'
    document.body.append(canvas)
    window.player = new ExercisePlayer(canvas, { data: '/data', accent: 0xff4a30 })
    window.player.pause()
    await new Promise((done) => setTimeout(done, 300))
  })
  for (let e = jobs.pop(); e; e = jobs.pop()) {
    const url = await page.evaluate(async ({ id, sex, muscles }) => {
      const { player } = window
      await player.load(id, sex, muscles.map((m) => m.share))
      player.seek(Math.round(player.frames * 0.3))
      const view = player.home
      const shot = document.createElement('canvas')
      shot.width = shot.height = player.canvas.width
      const ctx = shot.getContext('2d', { willReadFrequently: true })
      const size = shot.width
      // Large machines do not fit the square: step back until the edges are empty.
      for (let step = 0; step < 12; step++) {
        player.look(view)
        player.renderer.render(player.scene, player.camera)
        ctx.clearRect(0, 0, size, size)
        ctx.drawImage(player.canvas, 0, 0)
        const edges = [[0, 0, size, 2], [0, size - 2, size, 2], [0, 0, 2, size], [size - 2, 0, 2, size]]
        if (!edges.some((edge) => ctx.getImageData(...edge).data.some((v, i) => i % 4 === 3 && v > 60))) break
        view.distance *= 1.06
      }
      return shot.toDataURL('image/png')
    }, e)
    const png = join(temp, `${e.id}-${e.sex}.png`)
    writeFileSync(png, Buffer.from(url.split(',')[1], 'base64'))
    await promisify(execFile)('cwebp', ['-quiet', '-q', '82', png, '-o', file(e.id, e.sex)])
  }
}
await Promise.all([work(), work(), work()])
console.log(`Pictures made: ${count}`)
await browser.close()
await server.close()
