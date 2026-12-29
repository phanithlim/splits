<script setup lang="ts">
useHead({ title: 'Overview - Splits' })

const PANELS = ['Month', 'Fitness']

const { sync, watchSync } = useSync()
const overview = ref<Overview>()
const problem = ref('')
const monthNumber = ref(0)

// On a phone the two halves are side by side, to swipe between.
const panels = useTemplateRef('panels')
const panel = ref(0)

const month = computed(() => findMonth(monthNumber.value))
const monthBefore = computed(() => findMonth(monthNumber.value - 1))

function findMonth(number: number): RunMonth | undefined {
  if (overview.value === undefined) {
    return undefined
  }
  return overview.value.months.find(month => month.month === number)
}

const monthActivities = computed(() => {
  if (overview.value === undefined) {
    return []
  }
  const from = monthStart(overview.value.today, monthNumber.value)
  return overview.value.activities.filter(activity => activity.date.slice(0, 7) === from.slice(0, 7))
})

async function loadOverview() {
  problem.value = ''
  try {
    const answer = await callApi<Overview>('GET', '/api/v1/overview')
    overview.value = answer
    // Opens on this month, and keeps the chosen one when a sync brings new figures.
    if (month.value === undefined) {
      monthNumber.value = answer.months.length
    }
  } catch (error) {
    problem.value = errorMessage(error)
  }
}

function showPanel(index: number) {
  if (panels.value !== null) {
    panels.value.scrollTo({ left: index * panels.value.clientWidth, behavior: 'smooth' })
  }
}

function readPanel() {
  if (panels.value !== null) {
    panel.value = Math.round(panels.value.scrollLeft / panels.value.clientWidth)
  }
}

// Changes when a sync has saved something, and again when it ends.
watch(() => {
  if (sync.value === undefined) {
    return ''
  }
  return `${sync.value.last_success_at} ${sync.value.running}`
}, loadOverview)

onMounted(async () => {
  await loadOverview()
  try {
    await watchSync()
  } catch (error) {
    problem.value = errorMessage(error)
  }
})
</script>

<template>
  <div class="@container flex h-full min-h-124 flex-col gap-3">
    <UAlert
      v-if="problem !== ''"
      :title="problem"
      color="error"
      variant="subtle"
      class="shrink-0"
    />

    <LoadingLane
      v-if="overview === undefined && problem === ''"
      text="Opening your month"
      class="m-auto"
    />

    <ImportPanel v-else-if="sync !== undefined && !sync.import_done" />

    <template v-else-if="sync !== undefined && overview !== undefined && month !== undefined">
      <SyncNotice class="shrink-0" />

      <div
        ref="panels"
        class="flex min-h-0 flex-1 snap-x snap-mandatory scrollbar-none gap-4 overflow-x-auto overflow-y-hidden lg:grid lg:max-h-[80cqi] lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:grid-rows-[minmax(0,calc(40cqi+4.5rem))_minmax(11rem,1fr)] lg:gap-x-12 lg:gap-y-6 lg:overflow-visible"
        @scroll.passive="readPanel"
      >
        <!-- On a wide screen both sides share two rows, so the charts below stand on one line. -->
        <section
          aria-label="Month"
          class="flex min-h-0 w-full shrink-0 snap-start flex-col gap-4 lg:row-span-2 lg:grid lg:grid-rows-subgrid lg:gap-6"
        >
          <div class="flex min-h-0 flex-1 flex-col gap-4">
            <MonthTrack
              :today="overview.today"
              :month="month"
              :month-before="monthBefore"
              :activities="monthActivities"
              class="min-h-0 flex-1"
            />
            <RunTotalsList
              :totals="overview.totals"
              :today="overview.today"
            />
          </div>
          <RunMonthsChart
            v-model="monthNumber"
            :today="overview.today"
            :months="overview.months"
            class="h-42 shrink-0 lg:h-auto tall:max-lg:h-56 short:h-26"
          />
        </section>

        <section
          aria-label="Fitness"
          class="flex min-h-0 w-full shrink-0 snap-start flex-col gap-4 lg:row-span-2 lg:grid lg:grid-rows-subgrid lg:gap-6"
        >
          <div class="grid min-h-0 flex-2 grid-cols-2 grid-rows-[minmax(0,1fr)_minmax(0,1fr)] gap-x-5 gap-y-4 lg:gap-x-8 lg:gap-y-6">
            <Vo2Dial
              :now="overview.fitness_now.vo2max"
              :before="overview.fitness_before.vo2max"
              :year="overview.vo2max_year"
              :limits="overview.vo2max_limits"
            />
            <RecoveryBottle
              :percent="overview.fitness_now.recovery_pct"
              :level="overview.fitness_now.recovery_level"
            />
            <RunningSteps
              :fitness="overview.fitness_now"
              :levels="overview.running_levels"
              class="col-span-2"
            />
          </div>
          <LoadChart
            :days="overview.load"
            :status="overview.fitness_now.load_status"
            class="min-h-0 flex-1"
          />
        </section>
      </div>

      <div class="relative flex shrink-0 gap-1 rounded-lg bg-elevated p-1 lg:hidden">
        <ActiveMark
          :choice="panel"
          class="bg-default shadow-xs"
        />
        <button
          v-for="(name, index) in PANELS"
          :key="name"
          type="button"
          class="relative h-9 flex-1 rounded-md text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary"
          :class="index === panel ? 'text-highlighted' : 'text-muted'"
          :aria-pressed="index === panel"
          @click="showPanel(index)"
        >
          {{ name }}
        </button>
      </div>
    </template>
  </div>
</template>
