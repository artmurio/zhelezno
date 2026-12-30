import { exercises, gearName, groups, isCardio, muscleName, type Exercise } from '.'

export const plain = (text: string) => text.toLowerCase().replaceAll('ё', 'е')

const names = new Map(exercises.map((e) => [e, plain(e.name)]))
const texts = new Map(
  exercises.map((e) => [e, plain([e.name, muscleName(e.muscles[0].name), gearName(e.gear), isCardio(e) ? 'кардио' : '', e.id.replaceAll('-', ' ')].join(' '))]),
)

/** Searches by name, main muscle and equipment. Name matches come first. */
export function search(query: string, among: Exercise[] = exercises): Exercise[] {
  const words = plain(query).split(/\s+/).filter(Boolean)
  if (!words.length) return among
  const found = among.filter((e) => words.every((w) => texts.get(e)!.includes(w)))
  const named = (e: Exercise) => words.every((w) => names.get(e)!.includes(w))
  return [...found.filter(named), ...found.filter((e) => !named(e))]
}

export function inGroup(e: Exercise, title: string) {
  const group = groups.find((g) => g.title === title)
  if (!group) return true
  return isCardio(e) ? group.title === 'Кардио' : group.muscles.includes(e.muscles[0].name)
}

/** Exercises where this muscle does most of the work. */
export const trains = (e: Exercise, muscle: string) => !isCardio(e) && e.muscles[0].name === muscle
