<script setup lang="ts">
const props = defineProps<{
  activity: Activity
  sets: StrengthSet[]
  // The athlete moves while the details are read.
  loading: boolean
}>()

// Read as one sentence: 9.42 km in 54:10 at 5:45 /km.
const rest = computed(() => {
  const { activity } = props
  if (activity.distance_m !== null) {
    const time = `in ${formatClock(activity.duration_s)}`
    const hasSpeed = activity.pace_s_per_km !== null || activity.speed_kmh !== null
    return hasSpeed ? `${time} at ${formatPaceOrSpeed(activity)}` : time
  }
  if (activity.jumps !== null) {
    return `in ${formatClock(activity.duration_s)}`
  }
  const parts: string[] = []
  if (activity.sets !== null) {
    parts.push(plural(activity.sets, 'set'))
  }
  const lifted = liftedKg(groupExercises(props.sets, {}))
  if (lifted !== null) {
    parts.push(`${formatNumber(Math.round(lifted), 'kg')} lifted`)
  }
  return parts.join(', ')
})
</script>

<template>
  <header class="flex flex-wrap items-end justify-between gap-x-12 gap-y-3 lg:justify-start">
    <div class="group flex items-center gap-3">
      <SportFigure
        :sport="activity.sport"
        :moving="loading"
        endless
        class="opened-figure size-14 shrink-0"
        :class="KIND_TEXTS[activity.kind]"
      />
      <div>
        <h1 class="opened-name w-fit">
          {{ activity.sport }}
        </h1>
        <p class="text-sm text-muted">
          {{ formatDate(activity.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) }},
          {{ formatTimeOfDay(activity.started_at) }}
        </p>
      </div>
    </div>
    <p>
      <template v-if="activity.distance_m !== null">
        <span class="figure-hero text-highlighted">{{ (activity.distance_m / 1000).toFixed(2) }}</span>
        <span class="figure-large"> km</span>
      </template>
      <template v-else-if="activity.jumps !== null">
        <span class="figure-hero text-highlighted">{{ formatNumber(activity.jumps) }}</span>
        <span class="figure-large"> jumps</span>
      </template>
      <span
        v-else
        class="figure-hero text-highlighted"
      >{{ formatClock(activity.duration_s) }}</span>
      <span class="figure block">{{ rest }}</span>
    </p>
  </header>
</template>
