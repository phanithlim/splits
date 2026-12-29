export type ShareStyle = 'split' | 'poster' | 'sticker'
export type ShareSize = 'story' | 'post' | 'square'

export interface ShareFigure {
  name: string
  value: string
}

// What one activity can put on a picture.
export interface ShareCard {
  sport: string
  kind: Kind
  date: string
  amount: { value: string, unit: string }
  figures: ShareFigure[]
  effort: EffortPoint[]
  route: Spot[]
}

// What I chose for the picture.
export interface ShareChoices {
  style: ShareStyle
  size: ShareSize
  title: string
  place: string
  figures: string[]
  showsRoute: boolean
  photo: ImageBitmap | null
  // Which part of the photo is seen, from 0 to 1.
  photoX: number
  photoY: number
}

export const MOST_FIGURES = 3

function amountOf(activity: Activity, sets: StrengthSet[], metrics: Metric[]): { value: string, unit: string } {
  if (activity.distance_m !== null) {
    return { value: (activity.distance_m / 1000).toFixed(2), unit: 'km' }
  }
  if (activity.jumps !== null) {
    return { value: formatNumber(activity.jumps), unit: 'jumps' }
  }
  const floors = metricNumber(metrics, 'Floors')
  if (floors !== null && floors > 0) {
    return { value: formatNumber(floors), unit: 'floors' }
  }
  const lifted = liftedKg(groupExercises(sets, {}))
  if (lifted !== null && lifted > 0) {
    return { value: formatNumber(Math.round(lifted)), unit: 'kg lifted' }
  }
  return { value: formatClock(activity.duration_s), unit: '' }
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
function figuresOf(activity: Activity, sets: StrengthSet[], metrics: Metric[], hasTime: boolean): ShareFigure[] {
  const figures: ShareFigure[] = []
  const add = (name: string, value: string | undefined) => {
    if (value !== undefined) {
      figures.push({ name, value })
    }
  }
  if (hasTime) {
    add('Time', formatClock(activity.duration_s))
  }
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

export function shareCard(view: ActivityDetail): ShareCard {
  const { activity } = view
  const metrics = view.detail === null ? [] : view.detail.metrics
  const laps = view.detail === null ? [] : view.detail.laps
  const sets = view.detail === null ? [] : view.detail.sets
  const points = view.track === null ? [] : view.track.points
  const amount = amountOf(activity, sets, metrics)
  return {
    sport: activity.sport,
    kind: activity.kind,
    date: activity.date,
    amount,
    figures: figuresOf(activity, sets, metrics, amount.unit !== ''),
    effort: effortLine(activity, { laps, sets, metrics, points }),
    route: routeSpots(points)
  }
}

export function firstChoices(card: ShareCard): ShareChoices {
  return {
    style: 'split',
    size: 'story',
    title: card.sport,
    place: '',
    figures: card.figures.slice(0, MOST_FIGURES).map(figure => figure.name),
    showsRoute: true,
    photo: null,
    photoX: 0.5,
    photoY: 0.5
  }
}

// splits-2026-12-26-outdoor-run.png
export function shareFileName(card: ShareCard): string {
  return `splits-${card.date}-${card.sport.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')}.png`
}
