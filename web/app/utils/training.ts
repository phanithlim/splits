export type Kind = 'run' | 'strength' | 'other'

export interface Activity {
  id: string
  sport: string
  kind: Kind
  date: string
  started_at: string
  duration_s: number
  distance_m: number | null
  pace_s_per_km: number | null
  speed_kmh: number | null
  sets: number | null
  jumps: number | null
  avg_hr: number | null
  calories: number | null
}

export interface ActivityPage {
  activities: Activity[]
  page: number
  page_size: number
  total: number
  distance_m: number
  duration_s: number
  // Newest first. They follow the chosen sport, but not the chosen dates.
  months: MonthTotal[]
  sports: SportCount[]
  years: number[]
}

// Month looks like 2026-12.
export interface MonthTotal {
  month: string
  activities: number
  distance_m: number
  duration_s: number
}

// Counts follow the chosen dates, but not the chosen sport.
export interface SportCount {
  sport: string
  kind: Kind
  activities: number
}

export interface Lap {
  distance_m: number | null
  duration_s: number
  pace_s_per_km: number | null
  avg_hr: number | null
  climb_m: number | null
}

export interface StrengthSet {
  exercise: string
  duration_s: number
  reps: number | null
  weight_kg: number | null
}

// The names are those of the parts in assets/body.
export interface Muscles {
  main: string[]
  also: string[]
}

export interface ActivityDetail {
  activity: Activity
  detail: {
    metrics: { label: string, value: string }[]
    laps: Lap[]
    sets: StrengthSet[]
  } | null
  problem: string | null
  // By exercise name. Exercises that Splits does not know are missing.
  muscles: Record<string, Muscles>
  // Null until the file was downloaded.
  track: Track | null
}

// My other activities on the same route, newest first.
export interface Rivals {
  activity: Activity
  rivals: Activity[]
}

export interface Profile {
  birth_year: number | null
  sex: 'male' | 'female' | null
}

// Month 1 is January.
export interface RunMonth {
  month: number
  runs: number
  distance_km: number
  pace_s_per_km: number | null
}

export interface FitnessState {
  vo2max: number | null
  running_level: number | null
  threshold_pace_s: number | null
  threshold_hr: number | null
  recovery_pct: number | null
  recovery_level: string | null
  load_status: string | null
  race_5k_s: number | null
  race_10k_s: number | null
  race_half_s: number | null
  race_marathon_s: number | null
}

export interface LoadDay {
  date: string
  load_7_day: number | null
  load_6_week: number | null
}

// The last running level of a month, like 2026-01.
export interface MonthLevel {
  month: string
  level: number
}

export interface RunTotals {
  runs: number
  week_m: number
  year_m: number
  all_m: number
  longest_m: number
  since: string | null
}

export interface PersonalBest {
  name: string
  time_s: number
  date: string
}

export interface SportTotal {
  sport: string
  kind: Kind
  activities: number
  hours: number
  distance_km: number
}

// Every sport counts, but months are about running only.
export interface SportYear {
  year: number
  activities: number
  active_days: number
  hours: number
  distance_km: number
  climb_m: number | null
  // The most time is first.
  sports: SportTotal[]
  months: RunMonth[]
  // One number for each 7 days, from 1 January to the last week with sport.
  week_hours: number[]
}

// Both days are part of it.
export interface DayRange {
  from: string
  until: string
}

export interface YearReview {
  today: string
  // Newest first.
  years: number[]
  totals: SportYear
  // Newest first.
  activities: Activity[]
  longest_run: Activity | null
  best_week: { from: string, activities: number, duration_s: number }
  streak: { from: string, until: string, days: number }
  // One count for each hour of the day.
  start_hours: number[]
  personal_bests: PersonalBest[]
}

// Months and activities are those of this year, load covers the last 16 weeks.
export interface Overview {
  today: string
  months: RunMonth[]
  activities: Activity[]
  totals: RunTotals
  fitness_now: FitnessState
  fitness_before: FitnessState
  vo2max_year: { low: number, high: number } | null
  // The lowest value for Fair, Good, Excellent and Superior. Null without a profile.
  vo2max_limits: [number, number, number, number] | null
  running_levels: MonthLevel[]
  load: LoadDay[]
}

export function activityCount(count: number): string {
  return count === 1 ? '1 activity' : `${formatNumber(count)} activities`
}

// 19 activities, 63.5 km, 11 h 36 min
export function activityTotals(total: { activities: number, distance_m: number, duration_s: number }): string {
  const parts = [activityCount(total.activities)]
  if (total.distance_m > 0) {
    parts.push(formatKm(total.distance_m))
  }
  parts.push(formatDuration(total.duration_s))
  return parts.join(', ')
}

// Written out in full, so Tailwind finds the class names.
export const KIND_COLOURS: Record<Kind, string> = {
  run: 'bg-run',
  strength: 'bg-strength',
  other: 'bg-other'
}

export const KIND_TEXTS: Record<Kind, string> = {
  run: 'text-run',
  strength: 'text-strength',
  other: 'text-muted'
}

export const KIND_FILLS: Record<Kind, string> = {
  run: 'fill-run',
  strength: 'fill-strength',
  other: 'fill-other'
}

export const KIND_STROKES: Record<Kind, string> = {
  run: 'stroke-run',
  strength: 'stroke-strength',
  other: 'stroke-other'
}

// The distance, or the time of a sport without one.
export function activityAmount(activity: Activity): string {
  return activity.distance_m === null ? formatDuration(activity.duration_s) : formatKm(activity.distance_m)
}

// Rides give a speed, runs and walks a pace.
export function formatPaceOrSpeed(activity: Activity): string {
  if (activity.speed_kmh !== null && activity.speed_kmh > 0) {
    return `${activity.speed_kmh.toFixed(1)} km/h`
  }
  return formatPace(activity.pace_s_per_km)
}
