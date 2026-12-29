// The exercises that go somewhere. Inside and outside are the same family.
export type Travel = 'run' | 'walk' | 'ride' | 'hike' | 'other'

export interface TravelWords {
  name: string
  one: string
  many: string
  // Like 2026 in running.
  year: string
}

const FAMILIES: { travel: Travel, words: string[] }[] = [
  { travel: 'run', words: ['run'] },
  { travel: 'walk', words: ['walk'] },
  { travel: 'ride', words: ['cycling', 'bike', 'ride'] },
  { travel: 'hike', words: ['hike', 'trek'] }
]
export const TRAVELS: Record<Travel, TravelWords> = {
  run: { name: 'Running', one: 'run', many: 'runs', year: 'running' },
  walk: { name: 'Walking', one: 'walk', many: 'walks', year: 'walking' },
  ride: { name: 'Cycling', one: 'ride', many: 'rides', year: 'cycling' },
  hike: { name: 'Hiking', one: 'hike', many: 'hikes', year: 'hiking' },
  other: { name: 'Other', one: 'activity', many: 'activities', year: 'sport' }
}

export function travelOf(sport: string): Travel {
  const name = sport.toLowerCase()
  const found = FAMILIES.find(family => family.words.some(word => name.includes(word)))
  return found === undefined ? 'other' : found.travel
}

// The words for all of them together. Different sports have no better name than activities.
export function wordsOf(sports: string[]): TravelWords {
  const travels = new Set(sports.map(travelOf))
  const [first] = travels
  return first === undefined || travels.size > 1 ? TRAVELS.other : TRAVELS[first]
}

export function countText(count: number, { one, many }: TravelWords): string {
  return `${formatNumber(count)} ${count === 1 ? one : many}`
}

// Without a travel, these are all that have a distance.
export function onlyTravel(activities: Activity[], travel: Travel | undefined): Activity[] {
  return activities.filter(({ sport, distance_m: metres }) => metres !== null && metres > 0 && (travel === undefined || travelOf(sport) === travel))
}

// From the address of a page.
export function readTravel(text: unknown): Travel | undefined {
  return Object.keys(TRAVELS).find((travel): travel is Travel => travel === text)
}
