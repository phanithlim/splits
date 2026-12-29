export interface StudioAmount {
  name: string
  // Seconds when there is no unit.
  number: number
  unit: string
  decimals: number
}

export interface StudioFigure {
  name: string
  value: string
  // Only what can change on the way.
  live?: LiveFigure
}

// One kilometre, exercise, day or month.
export interface StudioPart {
  name: string
  // For a narrow column.
  short: string
  value: string
  // From 0 to 1. More effort is higher.
  high: number
}

// What one activity, several, or a whole year can put on a picture.
export interface StudioCard {
  title: string
  // The athlete to draw.
  sport: string
  when: string
  // The name of the file, without its ending.
  file: string
  // The first one is large at the start.
  amounts: [StudioAmount, ...StudioAmount[]]
  figures: StudioFigure[]
  effort: EffortPoint[]
  parts: StudioPart[]
  // One for each activity whose route is known, the oldest first.
  routes: Spot[][]
  // The same without doubles, and how often I ran each.
  ways: StudioWay[]
  // Of the single run with this route, to mark its kilometres.
  kilometres: number
  // The time of day of the start, or the usual one of several runs. In minutes after midnight.
  startedAt: number
  // In seconds.
  duration: number
  // The most time is first. Empty for a single activity.
  sports: SportTotal[]
  // The next new year, for a greeting.
  newYear: number
  // Only a year has it.
  year: YearArt | null
}

// More than this cannot be read on a phone.
export const MOST_PARTS = 14

// In a video the number grows with the share of the way.
export function amountText(amount: StudioAmount, share = 1): string {
  const number = amount.number * share
  if (amount.unit === '') {
    return formatClock(Math.round(number))
  }
  return amount.decimals === 0 ? formatNumber(Math.round(number)) : number.toFixed(amount.decimals)
}

// In December the next new year is closer than the last one.
export function newYearAfter(date: string): number {
  const year = Number(date.slice(0, 4))
  return Number(date.slice(5, 7)) > 6 ? year + 1 : year
}

// 22–28 December 2026, or 29 December 2026 – 4 January 2027.
export function daysText(from: string, until: string): string {
  const end = formatDate(until, { day: 'numeric', month: 'long', year: 'numeric' })
  if (from === until) {
    return end
  }
  if (from.slice(0, 7) === until.slice(0, 7)) {
    return `${Number(from.slice(8))}–${end}`
  }
  const isSameYear = from.slice(0, 4) === until.slice(0, 4)
  return `${formatDate(from, { day: 'numeric', month: 'long', year: isSameYear ? undefined : 'numeric' })} – ${end}`
}

// Each part is measured against the largest one.
export function withHighs(parts: { name: string, short: string, value: string, size: number }[]): StudioPart[] {
  const most = Math.max(1, ...parts.map(part => part.size))
  return parts.map(({ name, short, value, size }) => ({ name, short, value, high: size / most }))
}
