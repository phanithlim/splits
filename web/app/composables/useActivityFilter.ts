interface ActivityFilter {
  sport: string
  year: string
  // 1 is January. Only together with a year.
  month: string
}

// The address holds the filter, so Back and reload keep it.
export function useActivityFilter() {
  const route = useRoute()

  function read(name: string): string {
    return route.query[name] === undefined ? '' : String(route.query[name])
  }

  const filter = computed<ActivityFilter>(() => ({
    sport: read('sport'),
    year: read('year'),
    month: read('month')
  }))

  // The list with another sport or other dates. It starts again on the first page.
  function address(change: Partial<ActivityFilter>) {
    const next = { ...filter.value, ...change }
    const query: Record<string, string> = {}
    if (next.sport !== '') {
      query.sport = next.sport
    }
    if (next.year !== '') {
      query.year = next.year
    }
    if (next.month !== '') {
      query.month = next.month
    }
    return { path: '/activities', query }
  }

  return { filter, address }
}
