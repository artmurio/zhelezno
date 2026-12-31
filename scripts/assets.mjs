// Builds the catalog and copies 3D files only for the exercises in src/data/exercises.tsv.
//   node scripts/assets.mjs <catalog.json> <data folder>
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const [catalogFile, source] = process.argv.slice(2)
if (!catalogFile || !source) throw new Error('Two paths are needed: catalog.json and the data folder')

const rows = (file) => readFileSync(join(root, file), 'utf8').trim().split('\n').map((line) => line.split('\t'))
const mistakes = new Map(rows('scripts/mistakes.tsv'))
const upstream = new Map(JSON.parse(readFileSync(catalogFile, 'utf8')).map((e) => [e.id, e]))
const target = join(root, 'public/data')
const files = new Set(['skins/male.jpg', 'skins/female.jpg'])

function addClip(id, sex) {
  const name = `clips/${id}-${sex}.bin`
  const clip = readFileSync(join(source, name))
  const header = JSON.parse(clip.subarray(8, clip.readUInt32LE(4)).toString().replace(/\0+$/, ''))
  files.add(name)
  for (const type of ['json', 'bin']) {
    files.add(`rigs/${header.rig}.${type}`)
    const things = [header.prop, header.stationary, ...(header.pieces ?? []).map(([piece]) => piece), ...(header.rigid ?? [])]
    for (const thing of things) if (thing) files.add(`equipment/${thing}.${type}`)
  }
}

const catalog = rows('src/data/exercises.tsv').map(([id, name, unit, step, hands, gear]) => {
  const e = upstream.get(id)
  if (!e) throw new Error(`No such exercise: ${id}`)
  addClip(id, 'male')
  const maleOnly = !existsSync(join(source, `clips/${id}-female.bin`))
  if (!maleOnly) addClip(id, 'female')
  return {
    id,
    name,
    unit,
    step: Number(step ?? 1),
    hands: Number(hands ?? 1),
    // The source catalog sometimes has the wrong equipment.
    gear: gear ?? e.gear,
    ...(maleOnly && { maleOnly }),
    frames: e.frames,
    muscles: e.muscles,
    mistakes: e.mistakes.map((m) => {
      if (!mistakes.has(m.label)) throw new Error(`No translation: ${m.label}`)
      return { ...m, label: mistakes.get(m.label) }
    }),
  }
})

rmSync(target, { recursive: true, force: true })
for (const file of files) {
  mkdirSync(join(target, file, '..'), { recursive: true })
  cpSync(join(source, file), join(target, file))
}
writeFileSync(join(root, 'src/data/catalog.json'), '[\n' + catalog.map((e) => JSON.stringify(e)).join(',\n') + '\n]\n')
console.log(`${catalog.length} exercises, ${files.size} files`)
await import('./body.mjs')
