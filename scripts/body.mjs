// Builds the muscle map: one standing body with every muscle marked.
// Each exercise marks only the muscles it works, all of them on the same mesh, so together they cover the body.
//   node scripts/body.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const catalog = JSON.parse(readFileSync(join(root, 'src/data/catalog.json'), 'utf8'))
const file = (id) => join(root, `public/data/clips/${id}-male.bin`)

function read(id) {
  const bytes = readFileSync(file(id))
  const start = bytes.readUInt32LE(4)
  const header = JSON.parse(bytes.subarray(8, start).toString().replace(/\0+$/, ''))
  const section = (key) => bytes.subarray(start + header.layout[key][0], start + header.layout[key][0] + header.layout[key][1])
  return { header, section }
}

const muscles = [...new Set(catalog.flatMap((e) => e.muscles.map((m) => m.name)))].sort()
const clips = muscles.map(() => 0)
/** For each triangle, how many exercises call it by each muscle. Those where the muscle leads show it whole, so they weigh more. */
const votes = new Map()
const lead = 100
for (const { id, muscles: worked } of catalog) {
  const { header, section } = read(id)
  const faces = section('faces')
  let at = 0
  worked.forEach(({ name }, i) => {
    const muscle = muscles.indexOf(name)
    const weight = i ? 1 : lead
    if (header.counts[i + 1]) clips[muscle] += weight
    for (let left = header.counts[i + 1] / 3; left > 0; left--, at += 2) {
      const face = faces.readUInt16LE(at)
      if (!votes.has(face)) votes.set(face, muscles.map(() => 0))
      votes.get(face)[muscle] += weight
    }
  })
  if (at !== faces.length) throw new Error(`Muscles do not add up: ${id}`)
}

// Neighbours overlap. A triangle goes to the muscle that claims it most steadily,
// and between equals to the smaller one, or a large neighbour would cover it.
const sure = new Map([...votes].map(([face, count]) => [face, count.map((n, i) => n / clips[i])]))
const size = muscles.map((_, i) => [...sure.values()].filter((claims) => claims[i] > 0.5).length)
const [quads, flexors] = ['Quads', 'Hip Flexors'].map((name) => muscles.indexOf(name))
const groups = muscles.map(() => [])
for (const [face, claims] of sure) {
  const most = Math.max(...claims)
  const equal = muscles.map((_, i) => i).filter((i) => claims[i] > most - 0.1)
  // The hip flexors lie deep under the top of the thigh: a tap there means the quads.
  const outer = equal.includes(quads) ? equal.filter((i) => i !== flexors) : equal
  groups[outer.sort((a, b) => size[a] - size[b])[0]].push(face)
}
const empty = muscles.filter((_, i) => !groups[i].length)
if (empty.length) throw new Error(`Nothing marked: ${empty}`)

// The body stands as at the start of a deadlift without weight.
const { header, section } = read('bodyweight-deadlift')
const depth = section('depth').readFloatLE(0)
if (depth !== 0) throw new Error('The pose does not start upright')
const pose = section('good').subarray(0, 19 * 12 * 4)
const layout = {}
const parts = []
const add = (key, bytes) => {
  const offset = parts.reduce((sum, part) => sum + part.length, 0)
  layout[key] = [offset, bytes.length]
  parts.push(bytes)
}
add('depth', Buffer.alloc(4))
add('good', Buffer.concat([pose, pose]))
add('faces', Buffer.from(new Uint16Array(groups.flatMap((g) => g.sort((a, b) => a - b))).buffer))
const total = header.counts.reduce((sum, n) => sum + n, 0)
const marked = groups.map((g) => 3 * g.length)
const json = Buffer.from(
  JSON.stringify({
    rig: header.rig,
    rigHash: header.rigHash,
    fps: 30,
    steps: [[0]],
    paths: { good: 'good' },
    counts: [total - marked.reduce((sum, n) => sum + n, 0), ...marked],
    colors: [],
    camera: { center: [0, 0.906, 0], from: [0, 0.02, 1], height: 1.9, width: 1 },
    muscles,
    layout,
  }),
)
const start = Math.ceil((8 + json.length) / 16) * 16
const head = Buffer.alloc(start, ' ')
head.write('TTF1')
head.writeUInt32LE(start, 4)
json.copy(head, 8)
writeFileSync(file('body'), Buffer.concat([head, ...parts]))
console.log(`${muscles.length} muscles on the body, ${votes.size} triangles`)
