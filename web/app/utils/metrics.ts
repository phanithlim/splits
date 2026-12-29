export interface Metric {
  label: string
  value: string
}

// How much a training does for me, from 0 to 5.9. The words are those of COROS.
export interface Effect {
  name: string
  value: number
  word: string
}

export interface MetricGroups {
  effort: Metric[]
  movement: Metric[]
  effects: Effect[]
}

export const EFFECT_STEPS = ['Inefficient', 'Recovering', 'Maintaining', 'Improving', 'Optimized', 'Overreaching']

// The headline or the drawing of the page says these.
const SHOWN_ELSEWHERE = [
  'Distance', 'Workout Time', 'Average Pace', 'Average Speed', 'Sets',
  'Total Reps', 'Max Continuous Jumps', 'Average Rope Speed', 'Floors'
]
// COROS often sends the same value twice. The second one is shown only when it differs.
const COPIES: Record<string, string> = {
  'Total Time': 'Workout Time',
  'Moving Average Pace': 'Average Pace',
  'Moving Average Speed': 'Average Speed'
}
const EFFECTS: Record<string, string> = {
  'Aerobic TE': 'Aerobic',
  'Anaerobic TE': 'Anaerobic'
}
const EFFORT = ['Average Heart Rate', 'Average Power', 'Calories', 'Training Load', 'Training Focus', 'Perceived Effort']
const SHORT_NAMES: Record<string, string> = {
  'Average Heart Rate': 'Heart rate',
  'Average Power': 'Power',
  'Average Cadence': 'Cadence',
  'Average Stride Length': 'Stride',
  'Average Grade': 'Grade',
  'Moving Average Pace': 'Moving pace',
  'Moving Average Speed': 'Moving speed',
  'Max Speed': 'Top speed',
  'Adjusted Pace': 'Adjusted pace',
  'Best Kilometer': 'Best km',
  'Elevation Gain': 'Climb',
  'Elevation Gain / Loss': 'Up / down',
  'Total Ascent': 'Ascent',
  'Total Time': 'With pauses',
  'Training Load': 'Load',
  'Training Focus': 'Focus',
  'Perceived Effort': 'Felt'
}

export function findMetric(metrics: Metric[], label: string): string | undefined {
  const found = metrics.find(metric => metric.label === label)
  return found === undefined ? undefined : found.value
}

// 113 from "113 rpm". Null when COROS did not send it.
export function metricNumber(metrics: Metric[], label: string): number | null {
  const value = findMetric(metrics, label)
  const number = value === undefined ? Number.NaN : Number.parseFloat(value.replaceAll(',', ''))
  return Number.isNaN(number) ? null : number
}

// A label that Splits does not know keeps its name and lands in movement.
export function groupMetrics(metrics: Metric[]): MetricGroups {
  const groups: MetricGroups = { effort: [], movement: [], effects: [] }
  for (const { label, value } of metrics) {
    const original = COPIES[label]
    const isCopy = original !== undefined && findMetric(metrics, original) === value
    if (SHOWN_ELSEWHERE.includes(label) || isCopy) {
      continue
    }
    const effect = EFFECTS[label]
    if (effect !== undefined && !Number.isNaN(Number(value))) {
      const step = Math.min(EFFECT_STEPS.length - 1, Math.floor(Number(value)))
      groups.effects.push({ name: effect, value: Number(value), word: String(EFFECT_STEPS[step]) })
      continue
    }
    const name = SHORT_NAMES[label]
    const metric = { label: name === undefined ? label : name, value }
    if (EFFORT.includes(label)) {
      groups.effort.push(metric)
    } else {
      groups.movement.push(metric)
    }
  }
  return groups
}

export type Scene = '' | 'treadmill' | 'rope' | 'tower'

// The drawing that fits an activity. Empty when a map or charts say it best.
export function sceneOf(activity: Activity, metrics: Metric[]): Scene {
  const sport = activity.sport.toLowerCase()
  if (sport.includes('indoor run')) {
    return 'treadmill'
  }
  if (sport.includes('rope') && activity.jumps !== null && activity.jumps > 0) {
    return 'rope'
  }
  if (sport.includes('floor') && Number(metricNumber(metrics, 'Floors')) > 0) {
    return 'tower'
  }
  return ''
}

// With a distance and not inside, the watch knew where I was.
export function canHaveRoute(activity: Activity, metrics: Metric[]): boolean {
  const isInside = activity.sport.toLowerCase().includes('indoor')
  return !isInside && sceneOf(activity, metrics) === '' && activity.distance_m !== null
}
