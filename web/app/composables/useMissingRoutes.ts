// Reads the routes of several activities that are still at COROS.
export function useMissingRoutes(recap: () => Recap | undefined, reload: () => Promise<void>) {
  const reading = ref('')
  const routeProblem = ref('')

  const missing = computed(() => {
    const found = recap()
    return found === undefined ? [] : missingRoutes(found)
  })

  // One after the other, because COROS gives only some files per day.
  async function readRoutes() {
    const activities = missing.value
    let added = 0
    routeProblem.value = ''
    try {
      for (const activity of activities) {
        reading.value = `Reading ${added + 1} of ${activities.length}`
        await callApi('POST', `/api/v1/activities/${activity.id}/track`)
        added++
      }
    } catch (error) {
      routeProblem.value = `${added === 0 ? '' : `Added ${plural(added, 'route')}. `}${errorMessage(error)}`
    }
    // Those before the problem are saved.
    try {
      await reload()
    } catch (error) {
      routeProblem.value = errorMessage(error)
    }
    reading.value = ''
  }

  return { missing, reading, routeProblem, readRoutes }
}
