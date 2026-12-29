<script setup lang="ts">
definePageMeta({ fills: true })

const route = useRoute()
useHead({ title: `${route.params.year} - Splits Studio` })

const review = shallowRef<YearReview>()
const recap = shallowRef<Recap>()
const problem = ref('')

// From Year review it is the whole year, with the sports that have no distance.
const isWhole = computed(() => route.query.sport === undefined)
const card = computed(() => review.value === undefined || recap.value === undefined ? undefined : yearCard(review.value, recap.value))

const { missing, reading, routeProblem, readRoutes } = useMissingRoutes(() => recap.value, loadRoutes)

async function loadRoutes() {
  const { year } = route.params
  const query = new URLSearchParams({ from: `${year}-01-01`, until: `${year}-12-31` })
  const all = await callApi<Recap>('GET', `/api/v1/recap?${query}`)
  recap.value = isWhole.value ? all : { ...all, activities: onlyTravel(all.activities, readTravel(route.query.sport)) }
}

onMounted(async () => {
  try {
    const query = new URLSearchParams({ year: String(route.params.year) })
    const whole = await callApi<YearReview>('GET', `/api/v1/year-review?${query}`)
    await loadRoutes()
    review.value = isWhole.value ? whole : yearOfTravel(whole, readTravel(route.query.sport))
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
