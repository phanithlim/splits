export interface YearMedal {
  name: string
  value: string
  unit: string
  when: string
  more: string
  ribbon: Kind
  range: DayRange
  activity?: Activity
}

// The two ribbons of a medal, in a box of 100 by 128.
export const MEDAL_RIBBONS = ['M22 0 H44 L60 44 H40 Z', 'M78 0 H56 L40 44 H60 Z'] as const

function dayText(date: string): string {
  return formatDate(date, { day: 'numeric', month: 'short' })
}

// 6–12 Jul, or 29 Jun – 5 Jul.
function rangeText(from: string, until: string): string {
  if (from === until) {
    return dayText(from)
  }
  if (from.slice(0, 7) === until.slice(0, 7)) {
    return `${Number(from.slice(8))}–${dayText(until)}`
  }
  return `${dayText(from)} – ${dayText(until)}`
}

// A year without a run has two medals.
export function yearMedals({ longest_run: run, best_week: week, streak }: YearReview): YearMedal[] {
  const list: YearMedal[] = []
  if (run !== null) {
    list.push({
      name: 'Longest run',
      value: (Number(run.distance_m) / 1000).toFixed(1),
      unit: 'km',
      when: dayText(run.date),
      more: `in ${formatDuration(run.duration_s)}`,
      ribbon: 'run',
      range: { from: run.date, until: run.date },
      activity: run
    })
  }
  const sunday = addDays(week.from, 6)
  list.push({
    name: 'Fullest week',
    value: (week.duration_s / 3600).toFixed(1),
    unit: 'hours',
    when: rangeText(week.from, sunday),
    more: activityCount(week.activities),
    ribbon: 'strength',
    range: { from: week.from, until: sunday }
  })
  list.push({
    name: 'Longest streak',
    value: String(streak.days),
    unit: streak.days === 1 ? 'day' : 'days',
    when: rangeText(streak.from, streak.until),
    more: 'without a rest',
    ribbon: 'other',
    range: { from: streak.from, until: streak.until }
  })
  return list
}
