// Two runs of mine that start together. All of it is measured by distance, so an extra pause or bend does not matter.
export interface RaceSpot {
  time: number
  metres: number
  lngLat: [number, number]
}

export interface Race {
  mine: RaceSpot[]
  past: RaceSpot[]
  // What both have run. The race ends there.
  length: number
  mineTime: number
  pastTime: number
}

export interface RaceMoment {
  mine: RaceSpot
  past: RaceSpot
  // How long I passed here before my past self. Below zero I am behind.
  seconds: number
  metres: number
}

// A gap this many times longer than usual is a pause, and a pause does not count.
const PAUSE_STEPS = 3
const PAUSE_LEAST_S = 5

function usualStep(points: TrackPoint[]): number {
  const steps = points.slice(1).map((point, index) => point.time_s - timeAt(points, index)).sort((one, other) => one - other)
  const middle = steps[Math.floor(steps.length / 2)]
  return middle === undefined ? 0 : middle
}

export function toRaceSpots(points: TrackPoint[]): RaceSpot[] {
  const spots: RaceSpot[] = []
  const usual = usualStep(points)
  const longest = Math.max(PAUSE_LEAST_S, usual * PAUSE_STEPS)
  const first = points.find(point => point.lat !== null && point.lng !== null)
  if (first === undefined) {
    return spots
  }
  let lngLat: [number, number] = [Number(first.lng), Number(first.lat)]
  let metres = 0
  let time = 0
  points.forEach((point, index) => {
    const step = index === 0 ? 0 : point.time_s - timeAt(points, index - 1)
    time += step > longest ? usual : step
    // Without a new measurement the runner stays in the same place.
    if (point.lat !== null && point.lng !== null) {
      lngLat = [point.lng, point.lat]
    }
    if (point.distance_m !== null) {
      metres = Math.max(metres, point.distance_m)
    }
    spots.push({ time, metres, lngLat })
  })
  return spots
}

export function makeRace(mine: Track, past: Track): Race | undefined {
  const mineSpots = toRaceSpots(mine.points)
  const pastSpots = toRaceSpots(past.points)
  const mineEnd = mineSpots[mineSpots.length - 1]
  const pastEnd = pastSpots[pastSpots.length - 1]
  if (mineEnd === undefined || pastEnd === undefined) {
    return undefined
  }
  const length = Math.min(mineEnd.metres, pastEnd.metres)
  if (length === 0) {
    return undefined
  }
  return {
    mine: mineSpots,
    past: pastSpots,
    length,
    mineTime: raceSpot(mineSpots, 'metres', length).time,
    pastTime: raceSpot(pastSpots, 'metres', length).time
  }
}

// Where one runner is at a time, or when a distance is passed. Between two points the speed is even.
export function raceSpot(spots: RaceSpot[], by: 'time' | 'metres', value: number): RaceSpot {
  let low = 0
  let high = spots.length - 1
  while (low < high) {
    const middle = Math.floor((low + high) / 2)
    const spot = spots[middle] as RaceSpot
    if (spot[by] < value) {
      low = middle + 1
    } else {
      high = middle
    }
  }
  const after = spots[low] as RaceSpot
  const before = spots[Math.max(0, low - 1)] as RaceSpot
  if (after[by] === before[by]) {
    return after
  }
  const share = Math.min(1, Math.max(0, (value - before[by]) / (after[by] - before[by])))
  return {
    time: before.time + (after.time - before.time) * share,
    metres: before.metres + (after.metres - before.metres) * share,
    lngLat: [
      before.lngLat[0] + (after.lngLat[0] - before.lngLat[0]) * share,
      before.lngLat[1] + (after.lngLat[1] - before.lngLat[1]) * share
    ]
  }
}

// Who passed this place first, and by how much.
export function raceGap(race: Race, metres: number): number {
  return raceSpot(race.past, 'metres', metres).time - raceSpot(race.mine, 'metres', metres).time
}

export function raceMoment(race: Race, time: number): RaceMoment {
  const mine = raceSpot(race.mine, 'time', Math.min(time, race.mineTime))
  const past = raceSpot(race.past, 'time', Math.min(time, race.pastTime))
  // The one behind passes a place that the other one knows already.
  const seconds = raceGap(race, Math.min(mine.metres, past.metres))
  return { mine, past, seconds, metres: Math.round(mine.metres - past.metres) }
}

// The last part of the way, drawn behind a runner.
export function raceTail(spots: RaceSpot[], end: RaceSpot, metres: number): [number, number][] {
  const from = raceSpot(spots, 'metres', Math.max(0, end.metres - metres))
  const between = spots.filter(spot => spot.metres > from.metres && spot.metres < end.metres)
  return [from.lngLat, ...between.map(spot => spot.lngLat), end.lngLat]
}

// 25 s, or 1:12 min for a long run.
export function formatGap(seconds: number): string {
  const whole = Math.round(Math.abs(seconds))
  return whole < 60 ? `${whole}\u00A0s` : `${formatClock(whole)}\u00A0min`
}

export interface Finisher {
  activity: Activity
  place: number
  // How far it still had to go when the fastest one was there.
  behind: number
}

function metresPerSecond(activity: Activity): number {
  return Number(activity.distance_m) / activity.duration_s
}

// The fastest first, by speed: the same route is never exactly as long twice.
export function finishOrder(mine: Activity, rivals: Activity[]): Finisher[] {
  const length = Number(mine.distance_m)
  const sorted = [mine, ...rivals].sort((one, other) => metresPerSecond(other) - metresPerSecond(one))
  const best = metresPerSecond(sorted[0] as Activity)
  return sorted.map((activity, index) => ({
    activity,
    place: index + 1,
    behind: length * (1 - metresPerSecond(activity) / best)
  }))
}

// 1st, 2nd, 3rd, 11th.
export function ordinal(place: number): string {
  const rest = place % 100
  if (rest >= 11 && rest <= 13) {
    return `${place}th`
  }
  const ending = ['th', 'st', 'nd', 'rd'][place % 10]
  return `${place}${ending === undefined ? 'th' : ending}`
}
