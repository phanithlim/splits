// What only a picture of a year has.
export interface YearArt {
  year: number
  today: string
  months: YearMonth[]
  medals: YearMedal[]
}

const HOUR = 3600
// A week of rest is still a step of the line.
const LOWEST_WEEK = 0.05

// One step for each week, as high as its hours. It begins with my first week of sport.
function weekEffort(all: number[]): EffortPoint[] {
  const hours = all.slice(Math.max(0, all.findIndex(hour => hour > 0)))
  const most = Math.max(1, ...hours)
  return hours.flatMap((hour, index) => {
    const high = LOWEST_WEEK + hour / most * (1 - LOWEST_WEEK)
    return [{ at: index / hours.length, high }, { at: (index + 1) / hours.length, high }]
  })
}

function yearFigures({ totals, activities, best_week: week, streak, longest_run: run, personal_bests: bests }: YearReview): StudioFigure[] {
  const words = wordsOf(totals.sports.map(sport => sport.sport))
  const longest = Math.max(0, ...activities.map(activity => Number(activity.distance_m)))
  const figures: StudioFigure[] = [
    { name: countName(words), value: formatNumber(totals.activities), live: countingWhole(totals.activities) },
    { name: 'Time', value: formatNumber(Math.round(totals.hours), 'h'), live: countingWhole(totals.hours, 'h') },
    { name: 'Active days', value: formatNumber(totals.active_days), live: countingWhole(totals.active_days) }
  ]
  if (totals.distance_km > 0) {
    const metres = totals.distance_km * 1000
    figures.push({ name: 'Distance', value: formatKm(metres, 0), live: counting(metres, part => formatKm(part, 0)) })
  }
  if (totals.climb_m !== null) {
    figures.push({ name: 'Climb', value: formatNumber(totals.climb_m, 'm'), live: countingWhole(totals.climb_m, 'm') })
  }
  if (run !== null) {
    figures.push({ name: 'Longest run', value: formatKm(run.distance_m) })
  } else if (longest > 0 && words !== TRAVELS.other) {
    figures.push({ name: `Longest ${words.one}`, value: formatKm(longest) })
  }
  figures.push({ name: 'Fullest week', value: formatNumber(Math.round(week.duration_s / HOUR * 10) / 10, 'h') })
  figures.push({ name: 'Streak', value: plural(streak.days, 'day') })
  for (const best of bests) {
    figures.push({ name: `Best ${best.name.toLowerCase()}`, value: formatClock(best.time_s) })
  }
  return figures
}

function yearAmounts({ hours, activities, active_days: days, distance_km: km, sports }: SportYear): StudioCard['amounts'] {
  const time = { name: 'Time', number: hours, unit: 'hours', decimals: 0 }
  const counts = [
    countAmount(activities, wordsOf(sports.map(sport => sport.sport))),
    { name: 'Active days', number: days, unit: days === 1 ? 'active day' : 'active days', decimals: 0 }
  ]
  if (km === 0) {
    return [time, ...counts]
  }
  return [{ name: 'Distance', number: km, unit: 'km', decimals: 0 }, time, ...counts]
}

// From my first month of sport until today. Nine empty months say nothing.
function sportMonths({ totals, activities, today }: YearReview): YearMonth[] {
  const months = yearMonths(totals.year, byDate(activities)).filter(month => month.month <= today)
  return months.slice(Math.max(0, months.findIndex(month => month.seconds > 0)))
}

// Until 29 December, or October to December when the year is over.
function whenText({ totals, today }: YearReview, [first]: YearMonth[]): string {
  if (today < `${totals.year}-12-31`) {
    return `Until ${formatDate(today, { day: 'numeric', month: 'long' })}`
  }
  const start = first === undefined ? `${totals.year}-01-01` : `${first.month}-01`
  const name = formatDate(start, { month: 'long' })
  return name === 'December' ? name : `${name} to December`
}

// The kilometres of each month, or its hours when I went nowhere.
function monthParts(months: YearMonth[], { totals, activities }: YearReview): StudioPart[] {
  return withHighs(months.map(({ month, name, seconds }) => {
    const found = activities.filter(activity => activity.date.startsWith(month))
    const metres = found.reduce((sum, activity) => sum + Number(activity.distance_m), 0)
    const size = totals.distance_km > 0 ? metres : seconds
    const value = totals.distance_km > 0 ? formatKm(metres, 0) : formatNumber(Math.round(seconds / HOUR), 'h')
    return {
      name: formatDate(`${month}-01`, { month: 'long' }),
      short: name.slice(0, 3),
      value: size === 0 ? '' : value,
      size
    }
  }))
}

// The recap has the routes of the same year.
export function yearCard(review: YearReview, recap: Recap): StudioCard {
  const { totals, today } = review
  const months = sportMonths(review)
  const [first] = totals.sports
  const routes = recapRoutes(recap)
  return {
    title: `${totals.year} in ${wordsOf(totals.sports.map(sport => sport.sport)).year}`,
    sport: first === undefined ? '' : first.sport,
    when: whenText(review, months),
    file: `splits-${totals.year}-year`,
    amounts: yearAmounts(totals),
    figures: yearFigures(review),
    effort: weekEffort(totals.week_hours),
    parts: monthParts(months, review),
    routes,
    ways: waysOf(routes),
    kilometres: 0,
    startedAt: usualStart(review.activities),
    duration: Math.round(totals.hours * HOUR),
    sports: totals.sports,
    newYear: totals.year + 1,
    year: { year: totals.year, today, months, medals: yearMedals(review) }
  }
}
