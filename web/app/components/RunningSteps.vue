<script setup lang="ts">
const props = defineProps<{
  fitness: FitnessState
  levels: MonthLevel[]
}>()

const { width, height } = useBox('box')
const pointed = ref<number>()
// Room for the runner on the highest step.
const HEAD_ROOM = 26
const LOWEST_STEP = 10

const races = computed(() => [
  { name: '5K', seconds: props.fitness.race_5k_s },
  { name: '10K', seconds: props.fitness.race_10k_s },
  { name: 'Half', seconds: props.fitness.race_half_s },
  { name: 'Full', seconds: props.fitness.race_marathon_s }
])

const lowest = computed(() => Math.min(...props.levels.map(month => month.level)))
const highest = computed(() => Math.max(...props.levels.map(month => month.level)))
const stepWidth = computed(() => width.value / Math.max(1, props.levels.length))

const lastIndex = computed(() => props.levels.length - 1)
const shownIndex = computed(() => pointed.value === undefined ? lastIndex.value : pointed.value)
const shown = computed(() => props.levels[shownIndex.value])

const title = computed(() => {
  if (shown.value === undefined || pointed.value === undefined) {
    return 'Running fitness'
  }
  return formatDate(`${shown.value.month}-01`, { month: 'long', year: 'numeric' })
})
const level = computed(() => {
  if (shown.value === undefined || pointed.value === undefined) {
    return props.fitness.running_level
  }
  return shown.value.level
})

const change = computed(() => {
  const first = props.levels[0]
  const last = props.levels[lastIndex.value]
  if (first === undefined || last === undefined || lastIndex.value === 0) {
    return ''
  }
  const difference = Math.round((last.level - first.level) * 10) / 10
  const since = formatDate(`${first.month}-01`, { month: 'short' })
  if (difference === 0) {
    return `same as in ${since}`
  }
  return difference > 0 ? `${difference} up since ${since}` : `${-difference} down since ${since}`
})

function stepTop(index: number): number {
  const month = props.levels[index]
  const floor = height.value - LOWEST_STEP
  if (month === undefined || highest.value === lowest.value) {
    return floor
  }
  const share = (month.level - lowest.value) / (highest.value - lowest.value)
  return floor - share * (floor - HEAD_ROOM)
}

const stairs = computed(() => {
  let path = ''
  props.levels.forEach((_, index) => {
    path += `${index === 0 ? 'M' : 'L'}${index * stepWidth.value} ${stepTop(index)} h${stepWidth.value}`
  })
  return path
})

function point(event: PointerEvent) {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const index = Math.floor((event.clientX - box.left) / box.width * props.levels.length)
  pointed.value = Math.min(lastIndex.value, Math.max(0, index))
}
</script>

<template>
  <section class="flex min-h-0 min-w-0 flex-col">
    <div class="flex items-baseline justify-between gap-x-4">
      <h2 class="truncate">
        {{ title }}
      </h2>
      <p class="text-sm whitespace-nowrap text-muted tabular-nums">
        Threshold <span class="text-highlighted">{{ formatPace(fitness.threshold_pace_s) }}</span><span class="max-[400px]:hidden">, {{ formatNumber(fitness.threshold_hr, 'bpm') }}</span>
      </p>
    </div>
    <p class="flex flex-wrap items-baseline gap-x-2 text-sm text-muted">
      <span class="figure-large">{{ formatNumber(level) }}</span>
      <span class="short:hidden">{{ change }}</span>
    </p>
    <div
      ref="box"
      class="relative min-h-0 flex-1 touch-pan-y"
      role="img"
      :aria-label="`Running level by month: ${levels.map(month => `${formatDate(`${month.month}-01`, { month: 'long' })} ${month.level}`).join(', ')}`"
      @pointermove="point"
      @pointerdown="point"
      @pointerleave="pointed = undefined"
    >
      <svg
        v-if="width > 0 && height > HEAD_ROOM + LOWEST_STEP && levels.length > 0"
        :width="width"
        :height="height"
        fill="none"
        class="absolute inset-0"
      >
        <path
          :d="`${stairs} V${height} H0 Z`"
          class="fill-(--hill)"
        />
        <path
          :d="stairs"
          stroke-width="2"
          stroke-linejoin="round"
          class="stroke-(--ui-text-highlighted)"
        />
        <g
          class="runner stroke-run"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          :style="{ transform: `translate(${(shownIndex + 0.5) * stepWidth}px, ${stepTop(shownIndex)}px)` }"
        >
          <circle
            cx="3"
            cy="-21"
            r="2.5"
            class="fill-run"
          />
          <path d="M1.5 -16.5 L-1 -9 L4 -6.5 L2.5 -1.5 M-1 -9 L-3.5 -5 L-8 -5.5 M1.5 -16 L-3.5 -14.5 L-5 -11 M1.5 -16 L5 -12.5 L8.5 -14" />
        </g>
      </svg>
    </div>
    <dl class="flex flex-wrap justify-between gap-x-3 border-t border-accented pt-1.5 text-xs text-muted tabular-nums">
      <dt class="max-sm:sr-only">
        COROS predicts
      </dt>
      <dd
        v-for="race in races"
        :key="race.name"
        class="whitespace-nowrap"
      >
        {{ race.name }} <span class="font-semibold text-highlighted">{{ formatClock(race.seconds) }}</span>
      </dd>
    </dl>
  </section>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .runner {
    transition: transform 200ms cubic-bezier(0.23, 1, 0.32, 1);
  }
}
</style>
