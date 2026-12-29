// One press chooses many: the last one, a week, a month or the year.
export interface StudioPick {
  name: string
  ids: string[]
  // Its own page, when it is more than a list of activities.
  days?: DayRange
  year?: number
}

// A week starts on Monday, like on the other pages.
function weekOf(today: string): DayRange {
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7
  const from = addDays(today, -weekday)
  return { from, until: addDays(from, 6) }
}

function monthOf(today: string): DayRange {
  const from = `${today.slice(0, 7)}-01`
  const next = addDays(from, 31)
  return { from, until: addDays(`${next.slice(0, 7)}-01`, -1) }
}

function daysPick(name: string, runs: Activity[], days: DayRange): StudioPick {
  const ids = runs.filter(run => run.date >= days.from && run.date <= days.until).map(run => run.id)
  return { name, ids, days }
}

export function picksOf(recap: Recap, review: YearReview | undefined): StudioPick[] {
  const { activities: runs, today } = recap
  const [latest] = runs
  if (latest === undefined) {
    return []
  }
  const longest = runs.reduce((one, other) => Number(other.distance_m) > Number(one.distance_m) ? other : one)
  const week = weekOf(today)
  const month = monthOf(today)
  const before = monthOf(addDays(month.from, -1))
  const list: StudioPick[] = [
    { name: 'Latest', ids: [latest.id] },
    { name: 'Longest', ids: [longest.id] },
    daysPick('This week', runs, week),
    daysPick('Last week', runs, weekOf(addDays(week.from, -1))),
    daysPick(formatDate(month.from, { month: 'long' }), runs, month),
    daysPick(formatDate(before.from, { month: 'long' }), runs, before)
  ]
  if (review !== undefined) {
    const { year } = review.totals
    list.push({ name: String(year), ids: runs.filter(run => run.date.startsWith(String(year))).map(run => run.id), year })
  }
  // Two names for the same runs would be confusing.
  const keys = list.map(pick => pick.ids.join(' '))
  return list.filter((pick, index) => pick.ids.length > 0 && keys.indexOf(pick.ids.join(' ')) === index)
}
