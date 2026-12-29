<script setup lang="ts">
useHead({ title: 'Activities - Splits' })

const NEUTRAL = 'var(--ui-text-toned)'

const route = useRoute()
const result = ref<ActivityPage>()
const problem = ref('')
const loading = ref(false)
const list = useTemplateRef('list')
const listAddress = useListAddress()

const { filter } = useActivityFilter()
// The month under the pointer in the calendar.
const pointed = ref<string>()

const title = computed(() => {
  const { sport, year, month } = filter.value
  const name = sport === '' ? 'Activities' : sport
  if (year === '') {
    return name
  }
  return month === '' ? `${name} in ${year}` : `${name} in ${monthName(`${year}-${month.padStart(2, '0')}`)}`
})

const summary = computed(() => {
  if (result.value === undefined) {
    return ''
  }
  const month = result.value.months.find(total => total.month === pointed.value)
  if (month !== undefined) {
    return `${monthName(month.month)}: ${activityTotals(month)}`
  }
  if (result.value.total === 0) {
    return ''
  }
  return activityTotals({ ...result.value, activities: result.value.total })
})

// The calendar has the colour of the chosen sport.
const colour = computed(() => {
  if (result.value === undefined) {
    return NEUTRAL
  }
  const chosen = result.value.sports.find(entry => entry.sport === filter.value.sport)
  return chosen === undefined || chosen.kind === 'other' ? NEUTRAL : `var(--${chosen.kind})`
})

const page = computed({
  get: () => route.query.page === undefined ? 1 : Number(route.query.page),
  set: (value) => {
    navigateTo({ path: '/activities', query: { ...route.query, page: value === 1 ? undefined : value } })
  }
})

async function loadActivities() {
  loading.value = true
  problem.value = ''
  listAddress.value = route.fullPath
  try {
    const query = new URLSearchParams(route.query as Record<string, string>)
    result.value = await callApi<ActivityPage>('GET', `/api/v1/activities?${query}`)
    if (list.value !== null) {
      list.value.scrollTop = 0
    }
  } catch (error) {
    problem.value = errorMessage(error)
  } finally {
    loading.value = false
  }
}

watch(() => route.query, async () => {
  if (route.path === '/activities') {
    await loadActivities()
  }
})
onMounted(loadActivities)
</script>

<template>
  <div class="flex h-full min-h-150 flex-col gap-3 lg:min-h-100">
    <UAlert
      v-if="problem !== ''"
      :title="problem"
      color="error"
      variant="subtle"
      class="shrink-0"
    />

    <LoadingLane
      v-if="result === undefined && problem === ''"
      text="Opening your activities"
      class="m-auto"
    />

    <template v-if="result !== undefined">
      <header class="grid shrink-0 gap-x-12 gap-y-3 lg:grid-cols-[23rem_minmax(0,1fr)] lg:items-end">
        <div>
          <div class="flex h-8 items-center gap-3">
            <h1 class="truncate">
              {{ title }}
            </h1>
            <UButton
              v-if="filter.sport !== '' || filter.year !== ''"
              to="/activities"
              size="xs"
              color="neutral"
              variant="soft"
              icon="i-lucide-x"
              class="shrink-0"
            >
              Show all
            </UButton>
          </div>
          <p class="mb-2 h-5 text-sm text-muted">
            {{ summary }}
          </p>
          <MonthCalendar
            v-if="result.years.length > 0"
            v-model:pointed="pointed"
            :months="result.months"
            :years="result.years"
            :colour="colour"
          />
        </div>
        <SportPodium :sports="result.sports" />
      </header>
      <div
        v-if="result.activities.length > 0"
        ref="list"
        class="-mr-4 min-h-0 flex-1 scroll-panel"
      >
        <ActivityTable
          :activities="result.activities"
          :months="result.months"
          :is-one-month="filter.month !== ''"
          class="transition-opacity"
          :class="{ 'opacity-60': loading }"
        />
      </div>
      <p
        v-else
        class="text-muted"
      >
        {{ result.years.length > 0 ? 'No activities match. Choose another sport or month.' : 'Import your history on the Overview page first.' }}
      </p>
      <UPagination
        v-if="result.total > result.page_size"
        v-model:page="page"
        :total="result.total"
        :items-per-page="result.page_size"
        color="neutral"
        variant="ghost"
        active-variant="outline"
        :ui="{ first: 'max-[360px]:hidden', last: 'max-[360px]:hidden' }"
        class="shrink-0"
      />
    </template>
  </div>
</template>
