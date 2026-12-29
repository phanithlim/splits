// The streets under the routes. They are read when I choose a template that has them, once for each size.
export function useStreets(card: () => StudioCard, choices: () => StudioChoices) {
  const known = shallowRef<Record<string, ImageBitmap>>({})
  const loading = ref(false)
  const problem = ref('')

  // New routes can make the map larger, so they are a part of the name.
  const place = computed(() => `${choices().design} ${choices().size} ${card().routes.length}`)
  const streets = computed(() => {
    const found = known.value[place.value]
    return found === undefined ? null : found
  })
  const isWanted = computed(() => hasStreets(choices().design) && streets.value === null)

  async function readOnce() {
    if (!isWanted.value || loading.value) {
      return
    }
    const name = place.value
    const wanted = streetsPlace(card(), choices().design, STUDIO_SIZES[choices().size])
    if (wanted === undefined) {
      return
    }
    loading.value = true
    problem.value = ''
    try {
      const picture = await readStreets(wanted)
      known.value = { ...known.value, [name]: picture }
    } catch {
      problem.value = 'The streets cannot be loaded, so there are only the routes.'
    } finally {
      loading.value = false
    }
  }

  // Choosing the template again is a new try.
  watch(() => choices().design, () => {
    problem.value = ''
  })
  // Also when I chose another size while the first was still loading.
  watch([isWanted, place, loading], async () => {
    if (problem.value === '') {
      await readOnce()
    }
  }, { immediate: true })

  return { streets, loading, problem }
}
