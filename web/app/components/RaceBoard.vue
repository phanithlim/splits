<script setup lang="ts">
// The result, or who leads while the race goes on.
const props = defineProps<{
  race: Race
  moment: RaceMoment
  mine: Activity
  past: Activity
  isOver: boolean
}>()

const seconds = computed(() => props.isOver ? props.race.pastTime - props.race.mineTime : props.moment.seconds)
const isLevel = computed(() => Math.round(Math.abs(seconds.value)) === 0)

const word = computed(() => {
  if (isLevel.value) {
    return 'side by side'
  }
  if (props.isOver) {
    return seconds.value > 0 ? 'faster' : 'slower'
  }
  return seconds.value > 0 ? 'ahead' : 'behind'
})
const metres = computed(() => props.isOver || isLevel.value ? '' : formatNumber(Math.abs(props.moment.metres), 'm'))

const rows = computed(() => [
  { key: 'mine', activity: props.mine, time: Math.min(props.moment.mine.time, props.race.mineTime), end: props.race.mineTime },
  { key: 'past', activity: props.past, time: Math.min(props.moment.past.time, props.race.pastTime), end: props.race.pastTime }
])
</script>

<template>
  <header class="space-y-3">
    <h1>Race my past self</h1>
    <p>
      <span
        class="figure-hero"
        :class="seconds > 0 || isLevel ? 'text-run' : 'text-highlighted'"
      >{{ formatGap(seconds) }}</span> <span class="ml-1 figure-large">{{ word }}</span>
      <span class="figure block min-h-6 text-muted!">{{ metres === '' ? `over ${formatKm(race.length, 2)}` : metres }}</span>
    </p>
    <dl class="space-y-1.5 text-sm">
      <div
        v-for="row in rows"
        :key="row.key"
        class="flex items-center gap-3"
      >
        <dt class="flex flex-1 items-center gap-3">
          <span
            class="grid size-8 place-items-center rounded-full border-2"
            :class="row.key === 'mine' ? 'border-run bg-run text-inverted' : 'border-dashed border-inverted text-highlighted'"
          >
            <SportFigure
              :sport="row.activity.sport"
              class="size-5"
            />
          </span>
          {{ formatDate(row.activity.date, { day: 'numeric', month: 'long', year: 'numeric' }) }}
        </dt>
        <dd class="figure">
          {{ formatClock(Math.round(isOver ? row.end : row.time)) }}
        </dd>
      </div>
    </dl>
  </header>
</template>
