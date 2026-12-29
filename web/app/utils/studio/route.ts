export interface Box {
  x: number
  y: number
  width: number
  height: number
}

// From a place on the flat map to a place on the picture.
export interface RouteFit {
  scale: number
  x: number
  y: number
  width: number
  height: number
}

// Points closer than this make no difference on the picture.
const STEP = 4
// A watch rounds its places to a metre or so. On a short route that looks like small stairs.
const ROUNDED_METRES = 6
const WORLD_METRES = 40_075_017
const LEAST_SMOOTH = 3
const MOST_SMOOTH = 30
// A part of the flat map, about 4 cm. So nothing is divided by zero when I never moved.
const SMALLEST_ROUTE = 1e-9

export function fitRoute(spots: Spot[], box: Box): RouteFit {
  const left = Math.min(...spots.map(spot => spot.x))
  const top = Math.min(...spots.map(spot => spot.y))
  const wide = Math.max(...spots.map(spot => spot.x)) - left
  const high = Math.max(...spots.map(spot => spot.y)) - top
  const scale = Math.min(box.width / Math.max(wide, SMALLEST_ROUTE), box.height / Math.max(high, SMALLEST_ROUTE))
  return {
    scale,
    x: box.x + (box.width - wide * scale) / 2 - left * scale,
    y: box.y + (box.height - high * scale) / 2 - top * scale,
    width: wide * scale,
    height: high * scale
  }
}

// A video asks for the same line in every frame.
const known = new WeakMap<Spot[], { place: string, line: Spot[] }>()

export function routeLine(spots: Spot[], fit: RouteFit): Spot[] {
  const place = `${fit.scale} ${fit.x} ${fit.y}`
  const saved = known.get(spots)
  if (saved !== undefined && saved.place === place) {
    return saved.line
  }
  const smooth = Math.min(MOST_SMOOTH, Math.max(LEAST_SMOOTH, ROUNDED_METRES * fit.scale / WORLD_METRES))
  const line = smoothLine(evenLine(spots.map(spot => ({ x: fit.x + spot.x * fit.scale, y: fit.y + spot.y * fit.scale }))), smooth / STEP)
  known.set(spots, { place, line })
  return line
}

// The same line with a point after each step, also on a long straight part.
function evenLine(line: Spot[]): Spot[] {
  const [first] = line
  const even: Spot[] = first === undefined ? [] : [first]
  let last = first
  for (const spot of line) {
    while (last !== undefined && distance(spot, last) >= STEP) {
      const share: number = STEP / distance(spot, last)
      last = { x: last.x + (spot.x - last.x) * share, y: last.y + (spot.y - last.y) * share }
      even.push(last)
    }
  }
  return even
}

// Each point goes to the mean of its neighbours. The near ones count more.
function smoothLine(line: Spot[], width: number): Spot[] {
  const reach = Math.ceil(width * 3)
  const shares = Array.from({ length: reach + 1 }, (_, step) => Math.exp(-(step * step) / (2 * width * width)))
  return line.map((spot, index) => {
    // The same number at both sides, so the start and the finish stay where they are.
    const most = Math.min(reach, index, line.length - 1 - index)
    let { x, y } = spot
    let sum = 1
    for (let step = 1; step <= most; step++) {
      const before = line[index - step]
      const after = line[index + step]
      const share = shares[step]
      if (before !== undefined && after !== undefined && share !== undefined) {
        x += (before.x + after.x) * share
        y += (before.y + after.y) * share
        sum += 2 * share
      }
    }
    return { x: x / sum, y: y / sum }
  })
}

export function lengthOf(line: Spot[]): number {
  return line.reduce((sum, spot, index) => sum + distance(spot, line[index - 1]), 0)
}

// So many places on a line with the same way between them. The first and the last are its ends.
export function spotsAlong(line: Spot[], count: number): Spot[] {
  const step = lengthOf(line) / (count - 1)
  const spots: Spot[] = []
  let length = 0
  line.forEach((spot, index) => {
    const before = line[index - 1]
    const part = distance(spot, before)
    while (before !== undefined && part > 0 && spots.length < count - 1 && length + part >= spots.length * step) {
      const share = (spots.length * step - length) / part
      spots.push({ x: before.x + (spot.x - before.x) * share, y: before.y + (spot.y - before.y) * share })
    }
    length += part
  })
  const last = line[line.length - 1]
  return last === undefined ? spots : [...spots, last]
}

const knownEmpty = new WeakMap<Spot[], Spot>()
const TRIES = 9

// The place inside the box of a line that is the farthest from it, for a word.
export function emptiestSpot(line: Spot[]): Spot {
  const saved = knownEmpty.get(line)
  if (saved !== undefined) {
    return saved
  }
  const spots = spotsAlong(line, 90)
  const left = Math.min(...spots.map(spot => spot.x))
  const top = Math.min(...spots.map(spot => spot.y))
  const wide = Math.max(...spots.map(spot => spot.x)) - left
  const high = Math.max(...spots.map(spot => spot.y)) - top
  let best: Spot = { x: left + wide / 2, y: top + high / 2 }
  let farthest = 0
  for (let place = 0; place < TRIES * TRIES; place++) {
    const spot = { x: left + (place % TRIES + 0.5) / TRIES * wide, y: top + (Math.floor(place / TRIES) + 0.5) / TRIES * high }
    const nearest = Math.min(...spots.map(other => distance(spot, other)))
    if (nearest > farthest) {
      farthest = nearest
      best = spot
    }
  }
  knownEmpty.set(line, best)
  return best
}

// The first part of a line, for a route that draws itself.
export function partOfLine(line: Spot[], share: number): Spot[] {
  if (share >= 1) {
    return line
  }
  const wanted = lengthOf(line) * share
  const part: Spot[] = []
  let length = 0
  for (const [index, spot] of line.entries()) {
    const before = line[index - 1]
    const step = distance(spot, before)
    if (before !== undefined && length + step > wanted) {
      const rest = (wanted - length) / step
      part.push({ x: before.x + (spot.x - before.x) * rest, y: before.y + (spot.y - before.y) * rest })
      return part
    }
    length += step
    part.push(spot)
  }
  return part
}

// A year has many lines, and they are the same in every frame.
const knownPaths = new WeakMap<Spot[], Path2D>()

// Round corners between the points, because a watch measures in small jumps.
export function smoothPath(line: Spot[]): Path2D {
  const saved = knownPaths.get(line)
  if (saved !== undefined) {
    return saved
  }
  const path = new Path2D()
  line.forEach((spot, index) => {
    const next = line[index + 1]
    if (index === 0) {
      path.moveTo(spot.x, spot.y)
    } else if (next === undefined) {
      path.lineTo(spot.x, spot.y)
    } else {
      path.quadraticCurveTo(spot.x, spot.y, (spot.x + next.x) / 2, (spot.y + next.y) / 2)
    }
  })
  knownPaths.set(line, path)
  return path
}

function distance(one: Spot, other: Spot | undefined): number {
  return other === undefined ? 0 : Math.hypot(one.x - other.x, one.y - other.y)
}
