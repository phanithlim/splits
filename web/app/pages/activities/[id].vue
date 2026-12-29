<script setup lang="ts">
const route = useRoute()
const view = ref<ActivityDetail>()
const problem = ref('')

const lap = ref<number>()
const laps = computed(() => view.value === undefined || view.value.detail === null ? [] : view.value.detail.laps)
const sets = computed(() => view.value === undefined || view.value.detail === null ? [] : view.value.detail.sets)

const opened = useOpened()
const listAddress = useListAddress()

// The list already knows the main figures. The rest comes from COROS.
const activity = computed(() => {
  if (view.value !== undefined) {
    return view.value.activity
  }
  return opened.value !== undefined && opened.value.id === route.params.id ? opened.value : undefined
})

const isGym = computed(() => {
  if (view.value === undefined) {
    return activity.value !== undefined && activity.value.kind === 'strength'
  }
  return sets.value.length > 0
})

const metrics = computed<Metric[]>(() => {
  if (view.value === undefined) {
    return []
  }
  if (view.value.detail !== null) {
    return view.value.detail.metrics
  }
  return [
    { label: 'Average Heart Rate', value: formatNumber(view.value.activity.avg_hr, 'bpm') },
    { label: 'Calories', value: formatNumber(view.value.activity.calories, 'kcal') }
  ]
})
const groups = computed(() => groupMetrics(metrics.value))
// Two runs can be compared only by their place on the map.
const hasPlaces = computed(() => {
  if (view.value === undefined || view.value.track === null) {
    return false
  }
  return view.value.track.points.some(point => point.lat !== null)
})
const isLoading = computed(() => view.value === undefined && problem.value === '')

useHead({
  title: () => activity.value === undefined ? 'Activity - Splits' : `${activity.value.sport} - Splits`
})

onMounted(async () => {
  try {
    view.value = await callApi<ActivityDetail>('GET', `/api/v1/activities/${route.params.id}`)
    opened.value = view.value.activity
  } catch (error) {
    problem.value = errorMessage(error)
  }
})
</script>

<template>
  <div class="flex flex-col lg:h-full">
    <div class="mb-3 flex shrink-0 items-center justify-between gap-4">
      <UButton
        :to="listAddress"
        size="sm"
        color="neutral"
        variant="link"
        icon="i-lucide-arrow-left"
        class="px-0"
      >
        All activities
      </UButton>
      <div
        v-if="view !== undefined"
        class="flex gap-2"
      >
        <UButton
          v-if="hasPlaces"
          :to="`/activities/race/${view.activity.id}`"
          size="sm"
          color="neutral"
          variant="soft"
          icon="i-lucide-flag"
        >
          <span>Race<span class="max-sm:hidden"> my past self</span></span>
        </UButton>
        <UButton
          :to="`/studio/activity/${view.activity.id}`"
          size="sm"
          color="neutral"
          variant="soft"
          icon="i-lucide-images"
        >
          <span><span class="max-sm:hidden">Open in </span>Studio</span>
        </UButton>
      </div>
    </div>

    <UAlert
      v-if="problem !== ''"
      :title="problem"
      color="error"
      variant="soft"
    />
    <LoadingLane
      v-else-if="activity === undefined"
      text="Opening the activity"
      class="m-auto"
    />

    <!-- On a phone the map comes before the figures, on a wide screen it is beside them. -->
    <div
      v-else
      class="grid flex-1 gap-x-10 gap-y-5 lg:min-h-0"
      :class="isGym ? 'content-start lg:grid-rows-[auto_minmax(0,1fr)] lg:content-normal' : 'content-start lg:grid-cols-[24rem_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)] lg:content-normal'"
    >
      <div class="flex flex-wrap items-end gap-x-10 gap-y-4">
        <ActivityHeadline
          :activity="activity"
          :sets="sets"
          :loading="isLoading"
          class="w-full sm:w-auto"
        />
        <GhostLines
          v-if="isGym && isLoading"
          :rows="4"
          class="w-full sm:w-72"
        />
        <template v-if="isGym && view !== undefined">
          <MetricList
            :metrics="[...groups.effort, ...groups.movement]"
            class="w-full columns-2 gap-x-8 sm:w-72"
          />
          <EffectScale
            v-if="groups.effects.length > 0"
            :effects="groups.effects"
            :kind="activity.kind"
            class="w-full sm:w-80"
          />
        </template>
      </div>

      <!-- The page already has its shape, so nothing jumps when COROS answers. -->
      <GymLoading v-if="view === undefined && isGym" />
      <template v-else-if="view === undefined">
        <div class="grid min-h-80 place-items-center rounded-lg bg-elevated p-6 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <LoadingLane
            :sport="activity.sport"
            text="Reading the details from COROS"
          />
        </div>
        <GhostLines
          :rows="10"
          class="hidden lg:col-start-1 lg:row-start-2 lg:block"
        />
      </template>

      <GymPanel
        v-else-if="isGym"
        :sets="sets"
        :muscles="view.muscles"
      />

      <template v-else>
        <TrackPanel
          v-model="view.track"
          :activity="view.activity"
          :metrics="metrics"
          :laps="laps"
          :lap="lap"
          class="lg:row-span-2"
        />

        <div class="space-y-6 lg:col-start-1 lg:row-start-2 lg:min-h-0 lg:scroll-panel">
          <UAlert
            v-if="view.problem !== null"
            :title="view.problem"
            color="warning"
            variant="soft"
          />
          <MetricList
            :metrics="[...groups.effort, ...groups.movement]"
            class="columns-2 gap-x-8"
          />
          <EffectScale
            v-if="groups.effects.length > 0"
            :effects="groups.effects"
            :kind="view.activity.kind"
          />
          <LapTable
            v-if="laps.length > 1"
            v-model="lap"
            :laps="laps"
            :can-choose="view.track !== null"
          />
        </div>
      </template>
    </div>
  </div>
</template>
