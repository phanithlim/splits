<script setup lang="ts">
definePageMeta({ fills: true })
useHead({ title: 'Several runs - Splits Studio' })

const route = useRoute()
const recap = shallowRef<Recap>()
const problem = ref('')

// Either all activities of some days, or those that I chose.
const days = computed<DayRange | undefined>(() => {
  const { from, until } = route.query
  return from === undefined || until === undefined ? undefined : { from: String(from), until: String(until) }
})
const address = computed(() => {
  const query = new URLSearchParams(days.value === undefined ? { ids: String(route.query.ids) } : { from: days.value.from, until: days.value.until })
  return `/api/v1/recap?${query}`
})
const card = computed(() => recap.value === undefined || recap.value.activities.length === 0 ? undefined : recapCard(recap.value, days.value))

const { missing, reading, routeProblem, readRoutes } = useMissingRoutes(() => recap.value, loadRecap)

async function loadRecap() {
  const all = await callApi<Recap>('GET', address.value)
  recap.value = days.value === undefined ? all : { ...all, activities: onlyTravel(all.activities, readTravel(route.query.sport)) }
}

onMounted(async () => {
  try {
    await loadRecap()
    if (recap.value !== undefined && recap.value.activities.length === 0) {
      problem.value = 'There is nothing with a distance in these days.'
    }
  } catch (error) {
    problem.value = errorMessage(error)
  }
})
</script>

<template>
  <StudioLoading
    v-if="card === undefined"
    :problem="problem"
  />
  <StudioEditor
    v-else
    :card="card"
    :missing="missing.length"
    :reading="reading"
    :route-problem="routeProblem"
    @read-routes="readRoutes"
  />
</template>
