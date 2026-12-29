// The line that cuts a picture in two. Both go from 0 to 1, and a higher point is more effort.
export interface EffortPoint {
  at: number
  high: number
}

interface EffortSource {
  laps: Lap[]
  sets: StrengthSet[]
  metrics: Metric[]
  points: TrackPoint[]
}

const LINE_PARTS = 140
const LOWEST_SET = 0.14
const SET_GAP = 0.006
const EXERCISE_GAP = 0.022
const JUMPS_PER_ARC = 40
// Low and wide, like a hop.
const ARC_HEIGHT = 0.26
const ARC_PARTS = 10
const MOST_STAIRS = 30
const LOWEST_LAP = 0.15

// The mean of each part, so the line stays calm on a small picture.
function trackEffort(points: TrackPoint[], line: TrackLine): EffortPoint[] {
  const places = trackPlaces(points)
  const total = Number(places[places.length - 1])
  const sums = Array.from({ length: LINE_PARTS }, () => ({ sum: 0, count: 0 }))
  points.forEach((_, index) => {
    const share = trackShare(line, index)
    const part = sums[Math.min(LINE_PARTS - 1, Math.floor(Number(places[index]) / total * LINE_PARTS))]
    if (share !== null && part !== undefined) {
      part.sum += share
      part.count++
    }
  })
  const list: EffortPoint[] = []
  sums.forEach((part, index) => {
    if (part.count > 0) {
      list.push({ at: index / (LINE_PARTS - 1), high: part.sum / part.count })
    }
  })
  return list
}

// One step for each kilometre.
function lapEffort(laps: Lap[]): EffortPoint[] {
  const paces = laps.map(lap => lap.pace_s_per_km).filter(pace => pace !== null && pace > 0)
  const slowest = Math.max(...paces.map(Number))
  const fastest = Math.min(...paces.map(Number))
  const total = laps.reduce((sum, lap) => sum + lap.duration_s, 0)
  const list: EffortPoint[] = []
  let time = 0
  for (const lap of laps) {
    const share = lap.pace_s_per_km === null || lap.pace_s_per_km <= 0 || slowest === fastest ? 0.5 : (slowest - lap.pace_s_per_km) / (slowest - fastest)
    const high = LOWEST_LAP + share * (1 - LOWEST_LAP)
    list.push({ at: time / total, high })
    time += lap.duration_s
    list.push({ at: time / total, high })
  }
  return list
}

// Each set is a block: as wide as its reps and as high as its weight.
function setEffort(sets: StrengthSet[]): EffortPoint[] {
  const heaviest = Math.max(...sets.map(set => Number(set.weight_kg)))
  const gaps = sets.map((set, index): number => {
    const before = sets[index - 1]
    if (before === undefined) {
      return 0
    }
    return before.exercise === set.exercise ? SET_GAP : EXERCISE_GAP
  })
  const free = 1 - gaps.reduce((sum, gap) => sum + gap, 0)
  const reps = totalWidth(sets)
  const list: EffortPoint[] = []
  let at = 0
  sets.forEach((set, index) => {
    const high = heaviest === 0 ? 0.5 : Math.max(LOWEST_SET, Number(set.weight_kg) / heaviest)
    at += Number(gaps[index])
    list.push({ at, high: 0 }, { at, high })
    at += setWidth(set) / reps * free
    list.push({ at, high }, { at, high: 0 })
  })
  return list
}

function jumpEffort(jumps: number): EffortPoint[] {
  const arcs = Math.min(20, Math.max(5, Math.round(jumps / JUMPS_PER_ARC)))
  const list: EffortPoint[] = []
  for (let part = 0; part <= arcs * ARC_PARTS; part++) {
    list.push({ at: part / (arcs * ARC_PARTS), high: ARC_HEIGHT * Math.abs(Math.sin(part / ARC_PARTS * Math.PI)) })
  }
  return list
}

function stairEffort(floors: number): EffortPoint[] {
  const stairs = Math.min(MOST_STAIRS, floors)
  const list: EffortPoint[] = []
  for (let stair = 0; stair < stairs; stair++) {
    list.push({ at: stair / stairs, high: (stair + 1) / stairs }, { at: (stair + 1) / stairs, high: (stair + 1) / stairs })
  }
  return list
}

export function effortLine(activity: Activity, { laps, sets, metrics, points }: EffortSource): EffortPoint[] {
  if (sets.length > 0) {
    return setEffort(sets)
  }
  if (activity.jumps !== null && activity.jumps > 0) {
    return jumpEffort(activity.jumps)
  }
  const floors = metricNumber(metrics, 'Floors')
  if (floors !== null && floors > 0) {
    return stairEffort(floors)
  }
  // The hill says more about a hike than the pace.
  const lines = readTrackLines(points)
  const wanted: TrackFigure[] = activity.sport.toLowerCase().includes('hike') ? ['height', 'pace'] : ['pace', 'height']
  for (const figure of wanted) {
    const line = lines.find(candidate => candidate.figure === figure)
    if (line !== undefined) {
      return trackEffort(points, line)
    }
  }
  if (laps.length > 1) {
    return lapEffort(laps)
  }
  return [{ at: 0, high: 0.2 }, { at: 1, high: 0.8 }]
}
