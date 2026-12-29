<script setup lang="ts">
useHead({ title: 'Year review - Splits' })

const MARATHON_KM = 42.195

const route = useRoute()
const review = ref<YearReview>()
const problem = ref('')
const marked = ref<DayRange>()

const runKm = computed(() => {
  return review.value === undefined ? 0 : review.value.totals.months.reduce((sum, month) => sum + month.distance_km, 0)
})
const marathons = computed(() => Math.floor(runKm.value / MARATHON_KM))

const distanceText = computed(() => {
  if (review.value === undefined) {
    return ''
  }
  const { distance_km: km, climb_m: climb } = review.value.totals
  const distance = formatKm(km * 1000, 0)
  return climb === null ? `${distance}.` : `${distance} and ${formatNumber(climb, 'm')} up.`
})

async function loadReview() {
  problem.value = ''
  marked.value = undefined
  const query = route.query.year === undefined ? '' : `?year=${encodeURIComponent(String(route.query.year))}`
  try {
    review.value = await callApi<YearReview>('GET', `/api/v1/year-review${query}`)
  } catch (error) {
    problem.value = errorMessage(error)
  }
}

watch(() => route.query.year, loadReview)
onMounted(loadReview)
</script>

<template>
  <div class="flex flex-col gap-5 lg:h-full lg:min-h-140">
    <UAlert
      v-if="problem !== ''"
      :title="problem"
      color="error"
      variant="soft"
      class="shrink-0"
    />

    <LoadingLane
      v-if="review === undefined && problem === ''"
      text="Laying out the year"
      class="m-auto"
    />

    <template v-if="review !== undefined">
      <header class="flex shrink-0 flex-wrap items-start justify-between gap-x-10 gap-y-3">
        <div>
          <h1>{{ review.totals.year }} in review</h1>
          <p class="text-pretty text-muted">
            <span class="font-semibold text-highlighted">{{ activityCount(review.totals.activities) }}</span>
            on {{ plural(review.totals.active_days, 'day') }}, {{ distanceText }}
            <template v-if="marathons > 1">
              The {{ formatKm(runKm * 1000, 0) }} of running are {{ marathons }} marathons.
            </template>
          </p>
        </div>
        <div class="flex items-center gap-3">
          <nav
            v-if="review.years.length > 1"
            aria-label="Year"
            class="relative flex gap-1 rounded-lg bg-elevated p-1 text-sm"
          >
            <ActiveMark
              :choice="review.totals.year"
              class="bg-default"
            />
            <NuxtLink
              v-for="year in review.years"
              :key="year"
              :to="{ path: '/year', query: { year } }"
              class="relative rounded-md px-3 py-1 font-medium tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-primary"
              :class="year === review.totals.year ? 'text-highlighted' : 'text-muted hover:text-default'"
              :aria-current="year === review.totals.year ? 'page' : undefined"
            >
              {{ year }}
            </NuxtLink>
          </nav>
          <UButton
            :to="`/studio/year/${review.totals.year}`"
            color="neutral"
            variant="soft"
            icon="i-lucide-images"
          >
            Open in Studio
          </UButton>
        </div>
      </header>

      <div
        :key="review.totals.year"
        class="grid min-h-0 flex-1 gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)_auto]"
      >
        <YearDays
          :year="review.totals.year"
          :today="review.today"
          :activities="review.activities"
          :marked="marked"
          class="h-104 lg:h-auto"
        />
        <div class="flex min-h-0 flex-col gap-6">
          <YearMedals
            v-model:marked="marked"
            :review="review"
            class="lg:min-h-0 lg:flex-1"
          />
          <section
            v-if="review.personal_bests.length > 0"
            class="@container shrink-0"
          >
            <h2>Personal bests</h2>
            <ul class="mt-2 grid grid-cols-3 gap-2 @sm:grid-cols-5">
              <li
                v-for="best in review.personal_bests"
                :key="best.name"
              >
                <RaceBib :best="best" />
              </li>
            </ul>
          </section>
        </div>
        <YearRelay :totals="review.totals" />
        <StartHours
          :hours="review.start_hours"
          class="h-40 lg:h-auto"
        />
      </div>
    </template>
  </div>
</template>
