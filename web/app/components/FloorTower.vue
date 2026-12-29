<script setup lang="ts">
// The house I climbed: one storey for each floor, with its stairs.
const props = defineProps<{
  metrics: Metric[]
  duration: number
  points: TrackPoint[]
  pointed?: number
}>()

const LEFT = 8
const STEPS = 7
// Lower storeys have no room for steps, so their stairs are a plain slope.
const LOWEST_STEPS = 20
// Room for the athlete on the roof.
const ROOF = 64
const GROUND = 6
const LABELS = [1, 2, 5, 10, 20, 50]

const { width, height } = useBox('box')
const floors = computed(() => Number(metricNumber(props.metrics, 'Floors')))
const climb = computed(() => metricNumber(props.metrics, 'Elevation Gain'))

const storey = computed(() => (height.value - ROOF - GROUND) / floors.value)
const right = computed(() => width.value - 64)
const ground = computed(() => height.value - GROUND)

// One flight goes to the right, the next one back to the left.
function flight(floor: number): string {
  const from = floor % 2 === 0 ? LEFT + 14 : right.value - 14
  const to = floor % 2 === 0 ? right.value - 14 : LEFT + 14
  const base = ground.value - floor * storey.value
  if (storey.value < LOWEST_STEPS) {
    return `M${from} ${base}L${to} ${base - storey.value}`
  }
  let path = `M${from} ${base}`
  for (let step = 1; step <= STEPS; step++) {
    path += `V${(base - storey.value * step / STEPS).toFixed(1)}H${(from + (to - from) * step / STEPS).toFixed(1)}`
  }
  return path
}

const labels = computed(() => {
  const step = LABELS.find(candidate => candidate * storey.value >= 44)
  const list: { floor: number, y: number }[] = []
  if (step === undefined || storey.value <= 0) {
    return list
  }
  for (let floor = step; floor < floors.value - step / 2; floor += step) {
    list.push({ floor, y: ground.value - floor * storey.value })
  }
  list.push({ floor: floors.value, y: ground.value - floors.value * storey.value })
  return list
})

// How far up I was at the pointed place, from 0 to 1. On the roof when nothing is pointed at.
const share = computed(() => {
  if (props.pointed === undefined) {
    return 1
  }
  const heights = props.points.map(point => point.altitude_m).filter(value => value !== null)
  const point = props.points[props.pointed]
  const low = Math.min(...heights)
  const high = Math.max(...heights)
  if (point === undefined || point.altitude_m === null || low === high) {
    return 1
  }
  return (point.altitude_m - low) / (high - low)
})

const climbed = computed(() => share.value * floors.value)

const athlete = computed(() => {
  const floor = Math.min(floors.value - 1, Math.floor(climbed.value))
  const along = climbed.value - floor
  const across = floor % 2 === 0 ? along : 1 - along
  return {
    x: LEFT + 14 + (right.value - LEFT - 28) * across,
    y: ground.value - climbed.value * storey.value
  }
})
</script>

<template>
  <div class="flex flex-col gap-3">
    <p>
      <span class="figure-hero text-highlighted">{{ floors }}</span>
      <span class="figure-large"> floors</span>
      <span class="block text-sm text-muted">one every {{ Math.round(duration / floors) }} seconds</span>
    </p>
    <div
      ref="box"
      class="relative min-h-0 flex-1"
    >
      <svg
        v-if="width > 0 && storey > 0"
        :width="width"
        :height="height"
        fill="none"
        stroke-linejoin="round"
        class="absolute inset-0 text-xs"
        aria-hidden="true"
      >
        <rect
          :x="LEFT"
          :y="ground - floors * storey"
          :width="right - LEFT"
          :height="floors * storey"
          class="fill-(--ui-bg-elevated)"
        />
        <g
          v-for="floor in floors"
          :key="floor"
          class="floor"
          :style="{ animationDelay: `${floor * 700 / floors}ms` }"
        >
          <path
            :d="`M${LEFT} ${ground - floor * storey} H${right}`"
            class="stroke-(--ui-border-accented)"
          />
          <path
            :d="flight(floor - 1)"
            stroke-width="2.5"
            class="transition-[stroke] duration-200"
            :class="floor <= Math.ceil(climbed) ? 'stroke-run' : 'stroke-(--ui-border-accented)'"
          />
        </g>
        <path
          :d="`M${LEFT} ${ground} V${ground - floors * storey} M${right} ${ground} V${ground - floors * storey} M0 ${ground} H${width}`"
          stroke-width="3"
          stroke-linecap="round"
          class="stroke-(--ui-text-highlighted)"
        />
        <text
          v-for="label in labels"
          :key="label.floor"
          :x="right + 10"
          :y="label.y"
          dominant-baseline="central"
          class="fill-(--ui-text-muted) tabular-nums"
        >{{ climb === null ? label.floor : `${Math.round(climb * label.floor / floors)} m` }}</text>
        <SportFigure
          sport="Hike"
          :x="athlete.x - 27"
          :y="athlete.y - 53"
          width="54"
          height="54"
          class="text-highlighted"
        />
      </svg>
    </div>
  </div>
</template>

<style scoped>
/* The house is built from the ground up. */
@media (prefers-reduced-motion: no-preference) {
  .floor {
    animation: build 300ms ease-out backwards;
  }
}

@keyframes build {
  from { opacity: 0; }
}
</style>
