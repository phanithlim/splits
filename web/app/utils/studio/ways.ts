// One way that I ran, once or many times. Two runs around the same block are one drawing.
export interface StudioWay {
  route: Spot[]
  times: number
}

const WORLD_METRES = 40_075_017
const CHECKS = 48
// A watch is wrong by some metres, and I may cross a street.
const SAME_METRES = 45
const SAME_SIZE = 0.05
// A small detour at the start is still the same way.
const SAME_SHARE = 0.9
const NEAR_METRES = 5000
// Without the ends of the longest runs, so the usual streets are large.
const USUAL_FROM = 0.03

interface Place {
  middle: Spot
  size: number
}

// The flat map is wider near the poles, so a step on it is shorter there.
export function metresPerStep({ y }: Spot): number {
  return WORLD_METRES / Math.cosh(2 * Math.PI * y)
}

function placeOf(route: Spot[]): Place {
  const xs = route.map(spot => spot.x)
  const ys = route.map(spot => spot.y)
  const wide = Math.max(...xs) - Math.min(...xs)
  const high = Math.max(...ys) - Math.min(...ys)
  return { middle: { x: Math.min(...xs) + wide / 2, y: Math.min(...ys) + high / 2 }, size: Math.max(wide, high) }
}

function distanceToWay(spot: Spot, route: Spot[]): number {
  let nearest = Infinity
  let before = route[0]
  for (const next of route) {
    if (before === undefined) {
      return nearest
    }
    const wide = next.x - before.x
    const high = next.y - before.y
    const long = wide * wide + high * high
    const at = long === 0 ? 0 : Math.min(1, Math.max(0, ((spot.x - before.x) * wide + (spot.y - before.y) * high) / long))
    nearest = Math.min(nearest, Math.hypot(spot.x - before.x - wide * at, spot.y - before.y - high * at))
    before = next
  }
  return nearest
}

function liesOn(route: Spot[], other: Spot[], reach: number): boolean {
  const spots = spotsAlong(route, CHECKS)
  return spots.filter(spot => distanceToWay(spot, other) <= reach).length >= spots.length * SAME_SHARE
}

export function waysOf(routes: Spot[][]): StudioWay[] {
  const ways: (StudioWay & { place: Place })[] = []
  for (const route of routes) {
    const place = placeOf(route)
    const found = ways.find((way) => {
      const reach = Math.max(SAME_METRES / metresPerStep(place.middle), SAME_SIZE * Math.max(place.size, way.place.size))
      const apart = Math.hypot(place.middle.x - way.place.middle.x, place.middle.y - way.place.middle.y)
      // Most pairs are far apart, and that is fast to see.
      return apart <= 3 * reach && liesOn(route, way.route, reach) && liesOn(way.route, route, reach)
    })
    if (found === undefined) {
      ways.push({ route, times: 1, place })
    } else {
      found.times++
    }
  }
  return ways.map(({ route, times }) => ({ route, times }))
}

const knownNear = new WeakMap<Spot[][], { routes: Spot[][], corners: Spot[] }>()

// The routes around the place where I run most, and the corners of what they usually cover.
export function nearRoutes(routes: Spot[][]): { routes: Spot[][], corners: Spot[] } {
  const saved = knownNear.get(routes)
  if (saved !== undefined) {
    return saved
  }
  const places = routes.map(placeOf)
  let best: Spot[][] = []
  for (const { middle } of places) {
    const reach = NEAR_METRES / metresPerStep(middle)
    const near = routes.filter((_, index) => {
      const other = places[index]
      return other !== undefined && Math.hypot(other.middle.x - middle.x, other.middle.y - middle.y) <= reach
    })
    if (near.length > best.length) {
      best = near
    }
  }
  const spots = best.flat()
  const xs = spots.map(spot => spot.x).sort((one, other) => one - other)
  const ys = spots.map(spot => spot.y).sort((one, other) => one - other)
  const first = Math.floor(spots.length * USUAL_FROM)
  const last = spots.length - 1 - first
  const found = { routes: best, corners: [{ x: Number(xs[first]), y: Number(ys[first]) }, { x: Number(xs[last]), y: Number(ys[last]) }] }
  knownNear.set(routes, found)
  return found
}

// So many of a long list, from its start to its end.
export function pickEvenly<T>(list: T[], most: number): T[] {
  if (list.length <= most) {
    return list
  }
  return list.filter((_, index) => Math.floor(index * most / list.length) !== Math.floor((index - 1) * most / list.length))
}
