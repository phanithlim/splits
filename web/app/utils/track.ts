export type TrackFigure = 'pace' | 'pulse' | 'height'

export interface TrackPoint {
  time_s: number
  distance_m: number | null
  lat: number | null
  lng: number | null
  altitude_m: number | null
  hr: number | null
  pace_s_per_km: number | null
}

export interface Track {
  points: TrackPoint[]
}

// Points from one index to another, both included.
export interface TrackRange {
  from: number
  to: number
}

export interface TrackLine {
  figure: TrackFigure
  name: string
  unit: string
  values: (number | null)[]
  // The same with short gaps closed, for the drawing only.
  drawn: (number | null)[]
  // The bottom and the top of the drawing. For pace the bottom is the slowest.
  low: number
  high: number
}

export const ROUTE_STEPS = 5
// A stop at a traffic light would flatten the rest of the line.
const LEFT_OUT = 0.03
// The watch counts whole metres, so a slow pace jumps up and down without this.
const PACE_SMOOTH_S = 25
// A long activity is saved with a point every 20 seconds or so.
const FEWEST_AROUND = 2
const SLOPE_AROUND_S = 40
const LONGEST_GAP_S = 60
// The air pressure alone moves the height by this much.
const SMALLEST_HILL_M = 3

const FIGURES: { figure: TrackFigure, name: string, unit: string, read: (point: TrackPoint) => number | null }[] = [
  { figure: 'pace', name: 'Pace', unit: 'per km', read: point => point.pace_s_per_km },
  { figure: 'pulse', name: 'Heart rate', unit: 'bpm', read: point => point.hr },
  { figure: 'height', name: 'Height', unit: 'metres', read: point => point.altitude_m }
]

export function timeAt(points: TrackPoint[], index: number): number {
  const point = points[index]
  return point === undefined ? 0 : point.time_s
}

// The points before and after one point, up to some seconds away.
function pointsAround(points: TrackPoint[], index: number, seconds: number): TrackPoint[] {
  const time = timeAt(points, index)
  let from = index
  while (from > 0 && time - timeAt(points, from - 1) <= seconds) {
    from--
  }
  let to = index
  while (to < points.length - 1 && timeAt(points, to + 1) - time <= seconds) {
    to++
  }
  return points.slice(from, to + 1)
}

function smoothPace(points: TrackPoint[]): (number | null)[] {
  const step = timeAt(points, points.length - 1) / Math.max(1, points.length - 1)
  const seconds = Math.max(PACE_SMOOTH_S, step * (FEWEST_AROUND + 0.5))
  return points.map((point, index) => {
    if (point.pace_s_per_km === null) {
      return null
    }
    let speeds = 0
    let count = 0
    for (const near of pointsAround(points, index, seconds)) {
      if (near.pace_s_per_km !== null) {
        speeds += 1 / near.pace_s_per_km
        count++
      }
    }
    return Math.round(count / speeds)
  })
}

function closeGaps(points: TrackPoint[], values: (number | null)[]): (number | null)[] {
  const drawn = [...values]
  let before = -1
  values.forEach((value, index) => {
    if (value === null) {
      return
    }
    const start = values[before]
    const gap = timeAt(points, index) - timeAt(points, before)
    if (start !== undefined && start !== null && gap <= LONGEST_GAP_S) {
      for (let between = before + 1; between < index; between++) {
        drawn[between] = start + (value - start) * (between - before) / (index - before)
      }
    }
    before = index
  })
  return drawn
}

// How steep it is around one point. 0.1 is 10 % up.
export function slopeAround(points: TrackPoint[], index: number): number | null {
  const near = pointsAround(points, index, SLOPE_AROUND_S).filter(point => point.altitude_m !== null && point.distance_m !== null)
  const first = near[0]
  const last = near[near.length - 1]
  if (first === undefined || last === undefined) {
    return null
  }
  const metres = Number(last.distance_m) - Number(first.distance_m)
  return metres <= 0 ? null : (Number(last.altitude_m) - Number(first.altitude_m)) / metres
}

// Leaves out what the watch did not measure.
export function readTrackLines(points: TrackPoint[]): TrackLine[] {
  const lines: TrackLine[] = []
  for (const { figure, name, unit, read } of FIGURES) {
    const values = figure === 'pace' ? smoothPace(points) : points.map(read)
    const sorted = values.filter(value => value !== null).sort((one, other) => one - other)
    const low = sorted[Math.floor(sorted.length * LEFT_OUT)]
    const high = sorted[Math.ceil(sorted.length * (1 - LEFT_OUT)) - 1]
    if (low === undefined || high === undefined || low === high) {
      continue
    }
    if (figure === 'height' && high - low < SMALLEST_HILL_M) {
      continue
    }
    const drawn = closeGaps(points, values)
    if (figure === 'pace') {
      lines.push({ figure, name, unit, values, drawn, low: high, high: low })
    } else {
      lines.push({ figure, name, unit, values, drawn, low, high })
    }
  }
  return lines
}

// 0 is the bottom of the drawing, 1 the top.
export function trackShare(line: TrackLine, index: number): number | null {
  const value = line.drawn[index]
  if (value === undefined || value === null) {
    return null
  }
  const share = (value - line.low) / (line.high - line.low)
  return Math.min(1, Math.max(0, share))
}

// Each colour gets the same part of the route, so an even run still shows where it was faster.
// The limits are the values between two colours.
export function colourLimits(line: TrackLine): number[] {
  const sorted = line.drawn.filter(value => value !== null).sort((one, other) => one - other)
  if (line.low > line.high) {
    sorted.reverse()
  }
  const limits: number[] = []
  for (let step = 1; step < ROUTE_STEPS; step++) {
    limits.push(Number(sorted[Math.floor(sorted.length * step / ROUTE_STEPS)]))
  }
  return limits
}

// Null where the watch measured nothing.
export function colourStep(line: TrackLine, limits: number[], index: number): number | null {
  const value = line.drawn[index]
  if (value === undefined || value === null) {
    return null
  }
  return limits.filter(limit => line.low > line.high ? value <= limit : value >= limit).length
}

export function formatTrackValue(figure: TrackFigure, value: number | null): string {
  if (figure === 'pace') {
    return formatPace(value)
  }
  if (value === null) {
    return formatNumber(null)
  }
  return figure === 'pulse' ? formatNumber(value, 'bpm') : formatNumber(Math.round(value), 'm')
}

// Distance along the bottom, or time when the watch gave no distance.
export function trackPlaces(points: TrackPoint[]): number[] {
  const hasDistance = points.some(point => point.distance_m !== null && point.distance_m > 0)
  let last = 0
  return points.map((point) => {
    if (!hasDistance) {
      return point.time_s
    }
    if (point.distance_m !== null) {
      last = point.distance_m
    }
    return last
  })
}

// The laps follow each other, so their distances add up to the place on the route.
export function lapRange(laps: Lap[], lap: number, places: number[]): TrackRange | undefined {
  const chosen = laps[lap]
  if (chosen === undefined || chosen.distance_m === null) {
    return undefined
  }
  let start = 0
  for (const before of laps.slice(0, lap)) {
    start += Number(before.distance_m)
  }
  const from = nearestPlace(places, start)
  const to = nearestPlace(places, start + chosen.distance_m)
  return from < to ? { from, to } : undefined
}

export function nearestPlace(places: number[], place: number): number {
  let nearest = 0
  let smallest = Infinity
  places.forEach((candidate, index) => {
    const difference = Math.abs(candidate - place)
    if (difference < smallest) {
      smallest = difference
      nearest = index
    }
  })
  return nearest
}
