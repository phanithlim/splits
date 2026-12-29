const HOUR = 3600
const DAY_MS = 86_400_000

function daysBetween(from: string, until: string): number {
  return Math.round((Date.parse(until) - Date.parse(from)) / DAY_MS)
}

function mondayOf(date: string): string {
  return addDays(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7))
}

function fullestWeek(activities: Activity[]): YearReview['best_week'] {
  const weeks = new Map<string, YearReview['best_week']>()
  let best: YearReview['best_week'] = { from: '', activities: 0, duration_s: 0 }
  for (const activity of activities) {
    const from = mondayOf(activity.date)
    const before = weeks.get(from)
    const week = before === undefined ? { from, activities: 0, duration_s: 0 } : before
    week.activities++
    week.duration_s += activity.duration_s
    weeks.set(from, week)
    if (week.duration_s > best.duration_s) {
      best = week
    }
  }
  return best
}

// The most days one after the other.
function longestStreak(dates: string[]): YearReview['streak'] {
  let best: YearReview['streak'] = { from: '', until: '', days: 0 }
  let from = ''
  let last = ''
  for (const date of [...dates].sort()) {
    if (last === '' || daysBetween(last, date) > 1) {
      from = date
    }
    last = date
    const days = daysBetween(from, date) + 1
    if (days > best.days) {
      best = { from, until: date, days }
    }
  }
  return best
}

// The same year with one way to travel, or with all that have a distance.
export function yearOfTravel(review: YearReview, travel: Travel | undefined): YearReview {
  const moved = onlyTravel(review.activities, travel)
  const sports = sportTotals(moved)
  const dates = [...new Set(moved.map(activity => activity.date))]
  const hours = review.totals.week_hours.map(() => 0)
  for (const activity of moved) {
    const week = Math.floor(daysBetween(`${review.totals.year}-01-01`, activity.date) / 7)
    hours[week] = Number(hours[week]) + activity.duration_s / HOUR
  }
  return {
    ...review,
    activities: moved,
    // Splits only has the records of my runs.
    longest_run: travel === 'run' ? review.longest_run : null,
    personal_bests: travel === 'run' ? review.personal_bests : [],
    best_week: fullestWeek(moved),
    streak: longestStreak(dates),
    totals: {
      ...review.totals,
      activities: moved.length,
      active_days: dates.length,
      hours: moved.reduce((sum, activity) => sum + activity.duration_s, 0) / HOUR,
      distance_km: sports.reduce((sum, sport) => sum + sport.distance_km, 0),
      // Splits only knows it for all sports together.
      climb_m: null,
      sports,
      week_hours: hours
    }
  }
}
