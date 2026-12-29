const KM = 1000
// The slowest kilometre is still a column.
const LOWEST_KM = 0.3

function mainAmount(activity: Activity, sets: StrengthSet[], metrics: Metric[]): StudioAmount {
  if (activity.distance_m !== null) {
    return { name: 'Distance', number: activity.distance_m / 1000, unit: 'km', decimals: 2 }
  }
  if (activity.jumps !== null) {
    return { name: 'Jumps', number: activity.jumps, unit: 'jumps', decimals: 0 }
  }
  const floors = metricNumber(metrics, 'Floors')
  if (floors !== null && floors > 0) {
    return { name: 'Floors', number: floors, unit: 'floors', decimals: 0 }
  }
  const lifted = liftedKg(groupExercises(sets, {}))
  if (lifted !== null && lifted > 0) {
    return { name: 'Weight', number: lifted, unit: 'kg lifted', decimals: 0 }
  }
  return { name: 'Time', number: activity.duration_s, unit: '', decimals: 0 }
}

function climbOf(metrics: Metric[]): string | undefined {
  for (const label of ['Elevation Gain', 'Total Ascent', 'Elevation Gain / Loss']) {
    const value = findMetric(metrics, label)
    if (value !== undefined) {
      return value.split(' / ')[0]
    }
  }
  return undefined
}

// The first ones are chosen at the start. Heart rate is last, so it is shown only when I want it.
function figuresOf(activity: Activity, sets: StrengthSet[], metrics: Metric[], laps: Lap[], points: TrackPoint[]): StudioFigure[] {
  const figures: StudioFigure[] = []
  const live = liveFigures({ activity, laps, points }, climbOf(metrics))
  const add = (name: string, value: string | undefined) => {
    if (value !== undefined) {
      figures.push({ name, value, live: live[name] })
    }
  }
  add('Time', formatClock(activity.duration_s))
  if (activity.speed_kmh !== null && activity.speed_kmh > 0) {
    add('Speed', formatPaceOrSpeed(activity))
  } else if (activity.pace_s_per_km !== null) {
    add('Pace', formatPaceOrSpeed(activity))
  }
  if (sets.length > 0) {
    add('Sets', formatNumber(sets.length))
    add('Exercises', formatNumber(groupExercises(sets, {}).length))
  }
  add('Best series', findMetric(metrics, 'Max Continuous Jumps'))
  add('Rope speed', findMetric(metrics, 'Average Rope Speed'))
  add('Climb', climbOf(metrics))
  add('Best km', findMetric(metrics, 'Best Kilometer'))
  add('Cadence', findMetric(metrics, 'Average Cadence'))
  if (activity.calories !== null) {
    add('Energy', formatNumber(activity.calories, 'kcal'))
  }
  if (activity.avg_hr !== null) {
    add('Heart rate', formatNumber(activity.avg_hr, 'bpm'))
  }
  return figures
}

// Kilometres that follow each other are taken together on a long run.
function kmParts(laps: Lap[], hasSpeed: boolean): StudioPart[] {
  const step = Math.ceil(laps.length / MOST_PARTS)
  const isKm = laps.every((lap, index) => lap.distance_m === KM || index === laps.length - 1)
  const parts: { name: string, seconds: number }[] = []
  for (let first = 0; first < laps.length; first += step) {
    const group = laps.slice(first, first + step)
    const metres = group.reduce((sum, lap) => sum + Number(lap.distance_m), 0)
    const seconds = group.reduce((sum, lap) => sum + lap.duration_s, 0)
    const number = group.length === 1 ? String(first + 1) : `${first + 1}–${first + group.length}`
    if (metres > 0) {
      parts.push({ name: number, seconds: Math.round(seconds / metres * KM) })
    }
  }
  const slowest = Math.max(...parts.map(part => part.seconds))
  const fastest = Math.min(...parts.map(part => part.seconds))
  return parts.map(({ name, seconds }) => ({
    name: `${isKm ? 'Km' : 'Lap'} ${name}`,
    short: name,
    value: hasSpeed ? speedText(seconds) : formatClock(seconds),
    high: slowest === fastest ? 0.7 : LOWEST_KM + (slowest - seconds) / (slowest - fastest) * (1 - LOWEST_KM)
  }))
}

// The columns are as high as the weight that I lifted, or the sets without a weight.
function exerciseParts(sets: StrengthSet[]): StudioPart[] {
  const exercises = groupExercises(sets, {}).slice(0, MOST_PARTS)
  const hasWeights = Number(liftedKg(exercises)) > 0
  return withHighs(exercises.map((exercise) => {
    const heaviest = Math.max(...exercise.sets.map(set => Number(set.weight_kg)))
    const count = plural(exercise.sets.length, 'set')
    return {
      name: exercise.name,
      short: exercise.name,
      value: heaviest === 0 ? count : `${exercise.sets.length} × ${formatNumber(heaviest, 'kg')}`,
      size: hasWeights ? Number(liftedKg([exercise])) : exercise.sets.length
    }
  }))
}

export function activityCard(view: ActivityDetail): StudioCard {
  const { activity } = view
  const metrics = view.detail === null ? [] : view.detail.metrics
  const laps = view.detail === null ? [] : view.detail.laps
  const sets = view.detail === null ? [] : view.detail.sets
  const points = view.track === null ? [] : view.track.points
  const route = routeSpots(points)
  const routes = route.length > 1 ? [route] : []
  return {
    title: activity.sport,
    sport: activity.sport,
    when: daysText(activity.date, activity.date),
    file: `splits-${activity.date}-${activity.sport.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')}`,
    amounts: [mainAmount(activity, sets, metrics)],
    figures: figuresOf(activity, sets, metrics, laps, points),
    effort: effortLine(activity, { laps, sets, metrics, points }),
    parts: sets.length > 0 ? exerciseParts(sets) : kmParts(laps, Number(activity.speed_kmh) > 0),
    routes,
    ways: waysOf(routes),
    kilometres: Number(activity.distance_m) / KM,
    startedAt: minuteOfDay(activity),
    duration: activity.duration_s,
    sports: [],
    newYear: newYearAfter(activity.date),
    year: null
  }
}
