<script setup lang="ts">
// Who leads, along the whole way. Above the line it is me, below it my past self.
const props = defineProps<{
  race: Race
  pastName: string
  // Where the one behind is now. Undefined shows the whole race.
  place?: number
  playing: boolean
}>()

const emit = defineEmits<{
  point: [metres: number | undefined]
  play: []
}>()

const SAMPLES = 240
// Two runs with the same pace still get a line, not noise as high as the box.
const LEAST_S = 5
const TICK_STEPS = [0.5, 1, 2, 5, 10, 20]
const MOST_TICKS = 12
const EDGE = 4

const { width, height } = useBox('box')

const gaps = computed(() => {
  const list: number[] = []
  for (let sample = 0; sample <= SAMPLES; sample++) {
    list.push(raceGap(props.race, props.race.length * sample / SAMPLES))
  }
  return list
})
const most = computed(() => Math.max(LEAST_S, ...gaps.value))
const least = computed(() => Math.min(-LEAST_S, ...gaps.value))
const middle = computed(() => y(0))

function y(seconds: number): number {
  return EDGE + (most.value - seconds) / (most.value - least.value) * (height.value - 2 * EDGE)
}

const line = computed(() => gaps.value.map((gap, sample) => `${(sample / SAMPLES * width.value).toFixed(1)} ${y(gap).toFixed(1)}`).join('L'))
const area = computed(() => `M0 ${middle.value}L${line.value}L${width.value} ${middle.value}Z`)

const ticks = computed(() => {
  const km = props.race.length / 1000
  const step = TICK_STEPS.find(candidate => km / candidate <= MOST_TICKS)
  const list: { km: number, left: number }[] = []
  if (step === undefined) {
    return list
  }
  for (let value = 0; value <= km; value += step) {
    list.push({ km: value, left: value / km * 100 })
  }
  return list
})

const pointedGap = computed(() => props.place === undefined ? undefined : raceGap(props.race, props.place))
const text = computed(() => {
  if (props.place === undefined || pointedGap.value === undefined) {
    return 'Whole race'
  }
  return `${formatKm(props.place, 2)}, ${formatGap(pointedGap.value)} ${pointedGap.value < 0 ? 'behind' : 'ahead'}`
})

function point(event: PointerEvent) {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  emit('point', Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)) * props.race.length)
}

function step(share: number) {
  const now = props.place === undefined ? 0 : props.place
  emit('point', Math.min(props.race.length, Math.max(0, now + props.race.length * share)))
}
</script>

<template>
  <div class="flex flex-col">
    <div class="grid min-h-0 flex-1 grid-cols-[6.5rem_minmax(0,1fr)] sm:grid-cols-[8rem_minmax(0,1fr)]">
      <div class="relative pr-3 text-xs leading-tight">
        <p
          class="absolute top-0"
          :class="most > LEAST_S ? 'text-run' : 'text-dimmed'"
        >
          <span class="block text-sm font-semibold">I lead</span>
          <span class="tabular-nums">{{ most > LEAST_S ? `by up to ${formatGap(most)}` : '' }}</span>
        </p>
        <p
          class="absolute bottom-0"
          :class="least < -LEAST_S ? 'text-highlighted' : 'text-dimmed'"
        >
          <span class="block text-sm font-semibold">{{ pastName }} leads</span>
          <span class="tabular-nums">{{ least < -LEAST_S ? `by up to ${formatGap(least)}` : '' }}</span>
        </p>
      </div>
      <div
        ref="box"
        class="relative touch-pan-y rounded-sm focus-visible:outline-2 focus-visible:outline-primary"
        tabindex="0"
        role="slider"
        aria-label="Place in the race"
        :aria-valuemin="0"
        :aria-valuemax="Math.round(race.length)"
        :aria-valuenow="place === undefined ? 0 : Math.round(place)"
        :aria-valuetext="text"
        @pointermove="point"
        @pointerdown="point"
        @pointerleave="emit('point', undefined)"
        @blur="emit('point', undefined)"
        @keydown.right.prevent="step(0.01)"
        @keydown.left.prevent="step(-0.01)"
      >
        <svg
          v-if="width > 0"
          :width="width"
          :height="height"
          fill="none"
          aria-hidden="true"
          class="absolute inset-0"
        >
          <!-- The same area twice, cut at the line where we are together. -->
          <svg :height="middle">
            <path
              :d="area"
              class="fill-run"
            />
          </svg>
          <svg
            :y="middle"
            :height="Math.max(0, height - middle)"
          >
            <path
              :d="area"
              :transform="`translate(0 ${-middle})`"
              class="fill-(--ui-text-highlighted) opacity-70"
            />
          </svg>
          <line
            x1="0"
            :x2="width"
            :y1="middle"
            :y2="middle"
            class="stroke-(--ui-border-accented)"
          />
          <template v-if="place !== undefined && pointedGap !== undefined">
            <line
              :x1="place / race.length * width"
              :x2="place / race.length * width"
              y1="0"
              :y2="height"
              class="stroke-(--ui-text-highlighted)"
            />
            <circle
              :cx="place / race.length * width"
              :cy="y(pointedGap)"
              r="4.5"
              stroke-width="2"
              class="fill-(--ui-text-highlighted) stroke-(--ui-bg)"
            />
          </template>
        </svg>
      </div>
    </div>
    <div class="mt-1.5 grid grid-cols-[6.5rem_minmax(0,1fr)] sm:grid-cols-[8rem_minmax(0,1fr)]">
      <UButton
        size="xs"
        :icon="playing ? 'i-lucide-pause' : 'i-lucide-play'"
        class="justify-self-start"
        @click="emit('play')"
      >
        {{ playing ? 'Pause' : 'Race' }}
      </UButton>
      <div class="relative h-6 text-xs text-muted tabular-nums">
        <span
          v-for="tick in ticks"
          :key="tick.km"
          class="absolute first:translate-x-0 not-first:-translate-x-1/2"
          :style="{ left: `${tick.left}%` }"
        >{{ tick.km === 0 ? 'km' : tick.km }}</span>
      </div>
    </div>
  </div>
</template>
