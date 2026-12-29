// Several activities together. The answer of /api/v1/recap.
export interface Recap {
  today: string
  // Newest first.
  activities: Activity[]
  // By activity. Only the routes that Splits has already.
  routes: Record<string, [lat: number, lng: number][]>
}

const HOUR = 3600
const WEEK = 7
const LOWEST_DAY = 0.05

export function recapRoute(recap: Recap, id: string): Spot[] {
  const places = recap.routes[id]
  return places === undefined ? [] : places.map(([lat, lng]) => onFlatMap(lng, lat))
}

// The oldest first, like a year goes.
export function recapRoutes(recap: Recap): Spot[][] {
  return recap.activities.map(activity => recapRoute(recap, activity.id)).filter(route => route.length > 1).reverse()
}

export function missingRoutes({ activities, routes }: Recap): Activity[] {
  return activities.filter(activity => routes[activity.id] === undefined && canHaveRoute(activity, []))
}

export function sportTotals(activities: Activity[]): SportTotal[] {
  const list: SportTotal[] = []
  for (const { sport, kind, duration_s: seconds, distance_m: metres } of activities) {
    let total = list.find(candidate => candidate.sport === sport)
    if (total === undefined) {
      total = { sport, kind, activities: 0, hours: 0, distance_km: 0 }
      list.push(total)
    }
    total.activities++
    total.hours += seconds / HOUR
    total.distance_km += Number(metres) / 1000
  }
  return list.sort((one, other) => other.hours - one.hours)
}

function sumOf(activities: Activity[], figure: 'distance_m' | 'duration_s' | 'calories'): number {
  return activities.reduce((sum, activity) => sum + Number(activity[figure]), 0)
}

// Runs, walks, or activities when they are mixed.
export function countName({ many }: TravelWords): string {
  return many.slice(0, 1).toUpperCase() + many.slice(1)
}

export function countAmount(count: number, words: TravelWords): StudioAmount {
  return { name: countName(words), number: count, unit: count === 1 ? words.one : words.many, decimals: 0 }
}

// After midnight, where the activity was.
export function minuteOfDay(activity: Activity): number {
  return Number(activity.started_at.slice(11, 13)) * 60 + Number(activity.started_at.slice(14, 16))
}

// The one in the middle, because a mean of morning and evening would be noon.
export function usualStart(activities: Activity[]): number {
  const starts = activities.map(minuteOfDay).sort((one, other) => one - other)
  const middle = starts[Math.floor(starts.length / 2)]
  return middle === undefined ? 0 : middle
}

function recapAmounts(activities: Activity[]): StudioCard['amounts'] {
  const metres = sumOf(activities, 'distance_m')
  const days = byDate(activities).size
  const time = { name: 'Time', number: sumOf(activities, 'duration_s') / HOUR, unit: 'hours', decimals: 1 }
  const counts = [
    countAmount(activities.length, wordsOf(activities.map(activity => activity.sport))),
    { name: 'Active days', number: days, unit: days === 1 ? 'active day' : 'active days', decimals: 0 }
  ]
  if (metres === 0) {
    return [time, ...counts]
  }
  return [{ name: 'Distance', number: metres / 1000, unit: 'km', decimals: metres < 1_000_000 ? 1 : 0 }, time, ...counts]
}

function recapFigures(activities: Activity[]): StudioFigure[] {
  const metres = sumOf(activities, 'distance_m')
  const words = wordsOf(activities.map(activity => activity.sport))
  const calories = sumOf(activities, 'calories')
  // One activity needs no counting.
  const areSeveral = activities.length > 1
  const figures: StudioFigure[] = []
  if (areSeveral) {
    figures.push({ name: countName(words), value: formatNumber(activities.length), live: countingWhole(activities.length) })
  }
  const seconds = sumOf(activities, 'duration_s')
  figures.push({ name: 'Time', value: formatClock(seconds), live: countingClock(seconds) })
  if (areSeveral) {
    const days = byDate(activities).size
    figures.push({ name: 'Active days', value: formatNumber(days), live: countingWhole(days) })
  }
  if (metres > 0) {
    figures.push({ name: 'Distance', value: formatKm(metres), live: counting(metres, formatKm) })
  }
  if (metres > 0 && areSeveral) {
    figures.push({ name: 'Longest', value: formatKm(Math.max(...activities.map(activity => Number(activity.distance_m)))) })
  }
  // The mean of a run and a ride says nothing.
  if (metres > 0 && words === TRAVELS.ride) {
    figures.push({ name: 'Speed', value: `${(metres / seconds * 3.6).toFixed(1)} km/h` })
  } else if (metres > 0 && words !== TRAVELS.other) {
    figures.push({ name: 'Pace', value: formatPace(Math.round(seconds / metres * 1000)) })
  }
  if (calories > 0) {
    figures.push({ name: 'Energy', value: formatNumber(calories, 'kcal'), live: countingWhole(calories, 'kcal') })
  }
  return figures
}

// The days of a week, the weeks of a month, or each activity that I chose.
function recapParts(activities: Activity[], days: DayRange | undefined): StudioPart[] {
  const hasDistance = sumOf(activities, 'distance_m') > 0
  const part = (name: string, short: string, group: Activity[]) => {
    const size = sumOf(group, hasDistance ? 'distance_m' : 'duration_s')
    const value = hasDistance ? formatKm(size) : formatDuration(size)
    return { name, short, value: size === 0 ? '' : value, size }
  }
  if (days === undefined && activities.length <= MOST_PARTS) {
    return withHighs(activities.map((activity) => {
      const day = formatDate(activity.date, { day: 'numeric', month: 'short' })
      return part(`${day} ${activity.sport}`, day, [activity])
    }))
  }
  const [first] = activities
  const last = activities[activities.length - 1]
  if (first === undefined || last === undefined) {
    return []
  }
  const from = days === undefined ? first.date : days.from
  const until = days === undefined ? last.date : days.until
  const length = countDays(from, until)
  const step = length <= WEEK ? 1 : Math.max(WEEK, Math.ceil(length / MOST_PARTS))
  const parts: ReturnType<typeof part>[] = []
  for (let start = from; start <= until; start = addDays(start, step)) {
    const next = addDays(start, step)
    const group = activities.filter(activity => activity.date >= start && activity.date < next)
    if (step === 1) {
      parts.push(part(formatDate(start, { weekday: 'long' }), formatDate(start, { weekday: 'short' }), group))
    } else {
      const day = formatDate(start, { day: 'numeric', month: 'short' })
      parts.push(part(`From ${day}`, day, group))
    }
  }
  return withHighs(parts)
}

function countDays(from: string, until: string): number {
  return Math.round((Date.parse(until) - Date.parse(from)) / 86_400_000) + 1
}

// One step for each day, or for each activity that I chose.
function recapEffort(activities: Activity[], days: DayRange | undefined): EffortPoint[] {
  const steps: number[] = []
  if (days === undefined) {
    steps.push(...activities.map(activity => activity.duration_s))
  } else {
    const found = byDate(activities)
    for (let day = days.from; day <= days.until; day = addDays(day, 1)) {
      const list = found.get(day)
      steps.push(list === undefined ? 0 : sumOf(list, 'duration_s'))
    }
  }
  const most = Math.max(1, ...steps)
  return steps.flatMap((step, index) => {
    const high = LOWEST_DAY + step / most * (1 - LOWEST_DAY)
    return [{ at: index / steps.length, high }, { at: (index + 1) / steps.length, high }]
  })
}

function recapTitle(activities: Activity[], days: DayRange | undefined): string {
  if (days !== undefined) {
    return countDays(days.from, days.until) <= WEEK ? 'My week' : `My ${formatDate(days.from, { month: 'long' })}`
  }
  return countText(activities.length, wordsOf(activities.map(activity => activity.sport)))
}

// Without days, these are activities that I chose myself.
export function recapCard(recap: Recap, days: DayRange | undefined): StudioCard {
  const activities = [...recap.activities].reverse()
  const [first] = activities
  const last = activities[activities.length - 1]
  const range = { from: first === undefined ? recap.today : first.date, until: last === undefined ? recap.today : last.date }
  const sports = sportTotals(activities)
  const [main] = sports
  const routes = recapRoutes(recap)
  const shown = days === undefined ? range : { from: days.from, until: days.until > recap.today ? recap.today : days.until }
  return {
    title: recapTitle(activities, days),
    sport: main === undefined ? '' : main.sport,
    when: daysText(shown.from, shown.until),
    file: `splits-${shown.from}-${shown.until}`,
    amounts: recapAmounts(activities),
    figures: recapFigures(activities),
    effort: recapEffort(activities, days),
    parts: recapParts(activities, days),
    routes,
    ways: waysOf(routes),
    kilometres: activities.length === 1 ? sumOf(activities, 'distance_m') / 1000 : 0,
    startedAt: usualStart(activities),
    duration: sumOf(activities, 'duration_s'),
    sports,
    newYear: newYearAfter(shown.until),
    year: null
  }
}
