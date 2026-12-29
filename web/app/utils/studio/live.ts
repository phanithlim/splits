// What a small figure says in the video while I am on the way. The end is always the figure itself.
export interface LiveFigure {
  // For a share of the way, from 0 to 1.
  at: (share: number) => string
  // Goes up and down, so it changes only some times a second and can be read.
  isMeasured: boolean
}

interface LiveSource {
  activity: Activity
  laps: Lap[]
  points: TrackPoint[]
}

const KMH = 3600

export function counting(number: number, format: (number: number) => string): LiveFigure {
  return { at: share => format(number * share), isMeasured: false }
}

export function countingWhole(number: number, unit = ''): LiveFigure {
  return counting(number, share => formatNumber(Math.round(share), unit))
}

export function countingClock(seconds: number): LiveFigure {
  return counting(seconds, share => formatClock(Math.round(share)))
}

// The number of the big figure is always live, unless I stopped it.
export function isLive({ moment, choices }: Drawing, name: string): boolean {
  return moment.share < 1 && !choices.still.includes(name)
}

export function figureText(drawing: Drawing, { name, value, live }: StudioFigure): string {
  if (live === undefined || !isLive(drawing, name)) {
    return value
  }
  return live.at(live.isMeasured ? drawing.moment.calm : drawing.moment.share)
}

// So many metres up until each point, as a share of all.
function climbShares(points: TrackPoint[]): number[] {
  let before: number | null = null
  let sum = 0
  const sums = points.map(({ altitude_m: height }) => {
    if (height !== null) {
      sum += before === null ? 0 : Math.max(0, height - before)
      before = height
    }
    return sum
  })
  return sums.map(part => sum === 0 ? 0 : part / sum)
}

// The pace of the kilometre that I am in.
function lapPace(laps: Lap[], share: number): number | null {
  const metres = laps.reduce((sum, lap) => sum + Number(lap.distance_m), 0) * share
  let end = 0
  for (const lap of laps) {
    end += Number(lap.distance_m)
    if (end >= metres) {
      return lap.pace_s_per_km
    }
  }
  return null
}

// 24.3, for a ride.
export function speedText(secondsPerKm: number): string {
  return (KMH / secondsPerKm).toFixed(1)
}

// Only what the watch measured on the way. Without its file, the pace is the one of each kilometre.
export function liveFigures({ activity, laps, points }: LiveSource, climb: string | undefined): Record<string, LiveFigure> {
  const live: Record<string, LiveFigure> = { Time: countingClock(activity.duration_s) }
  if (activity.calories !== null) {
    live.Energy = countingWhole(activity.calories, 'kcal')
  }
  const setPace = (paceAt: (share: number) => number | null) => {
    live.Pace = { at: share => formatPace(paceAt(share)), isMeasured: true }
    live.Speed = {
      at: (share) => {
        const pace = paceAt(share)
        return pace === null || pace === 0 ? formatNumber(null) : `${speedText(pace)} km/h`
      },
      isMeasured: true
    }
  }
  if (laps.length > 1 && laps.every(lap => lap.pace_s_per_km !== null)) {
    setPace(share => lapPace(laps, share))
  }
  if (points.length < 2) {
    return live
  }

  const places = trackPlaces(points)
  const long = Number(places[places.length - 1])
  const pointAt = (share: number) => nearestPlace(places, share * long)
  // The watch counts pauses too, so its clock is made as long as the figure.
  const clock = activity.duration_s / Math.max(1, timeAt(points, points.length - 1))
  live.Time = {
    at: share => formatClock(Math.round(clock * timeAt(points, pointAt(share)))),
    isMeasured: false
  }
  for (const line of readTrackLines(points)) {
    const valueAt = (share: number) => {
      const value = line.drawn[pointAt(share)]
      return value === undefined || value === null ? null : Math.round(value)
    }
    if (line.figure === 'pace') {
      setPace(valueAt)
    }
    if (line.figure === 'pulse') {
      live['Heart rate'] = { at: share => formatNumber(valueAt(share), 'bpm'), isMeasured: true }
    }
  }
  const metres = climb === undefined ? Number.NaN : Number.parseFloat(climb.replaceAll(',', ''))
  const climbed = climbShares(points)
  if (metres > 0 && Number(climbed[climbed.length - 1]) > 0) {
    live.Climb = { at: share => formatNumber(Math.round(metres * Number(climbed[pointAt(share)])), 'm'), isMeasured: false }
  }
  return live
}
