// The time of one kind of activity on one day.
export interface DayPart {
  kind: Kind
  seconds: number
}

export interface YearDay {
  date: string
  // Empty on a rest day. The most time is first.
  parts: DayPart[]
  seconds: number
}

export interface YearMonth {
  month: string
  name: string
  seconds: number
  days: YearDay[]
}

const MONTHS = 12

export function byDate(activities: Activity[]): Map<string, Activity[]> {
  const days = new Map<string, Activity[]>()
  for (const activity of activities) {
    const list = days.get(activity.date)
    if (list === undefined) {
      days.set(activity.date, [activity])
    } else {
      list.push(activity)
    }
  }
  return days
}

function partsOf(activities: Activity[]): DayPart[] {
  const parts: DayPart[] = []
  for (const activity of activities) {
    const found = parts.find(part => part.kind === activity.kind)
    if (found === undefined) {
      parts.push({ kind: activity.kind, seconds: activity.duration_s })
    } else {
      found.seconds += activity.duration_s
    }
  }
  return parts.sort((one, other) => other.seconds - one.seconds)
}

function secondsOf(parts: { seconds: number }[]): number {
  return parts.reduce((sum, part) => sum + part.seconds, 0)
}

export function yearMonths(year: number, activities: Map<string, Activity[]>): YearMonth[] {
  const list: YearMonth[] = []
  for (let number = 1; number <= MONTHS; number++) {
    const month = `${year}-${String(number).padStart(2, '0')}`
    const days: YearDay[] = []
    for (let date = `${month}-01`; date.startsWith(month); date = addDays(date, 1)) {
      const found = activities.get(date)
      const parts = found === undefined ? [] : partsOf(found)
      days.push({ date, parts, seconds: secondsOf(parts) })
    }
    list.push({ month, name: formatDate(`${month}-01`, { month: 'short' }), seconds: secondsOf(days), days })
  }
  return list
}
