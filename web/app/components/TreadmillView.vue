<script setup lang="ts">
// The treadmill stands as steep as it was, and follows the pointed place.
const props = defineProps<{
  activity: Activity
  metrics: Metric[]
  points: TrackPoint[]
  line?: TrackLine
  pointed?: number
}>()

// The back end of the deck, around which it tilts.
const PIVOT = { x: 130, y: 262 }
const DECK = 350
const FLOOR = 300
// One metre of the belt, in the units of the drawing.
const METRE = 45
const BELT_MARK = 36

const slope = computed(() => {
  if (props.pointed !== undefined) {
    return slopeAround(props.points, props.pointed)
  }
  const grade = metricNumber(props.metrics, 'Average Grade')
  return grade === null ? null : grade / 100
})

const pace = computed(() => {
  if (props.pointed !== undefined && props.line !== undefined) {
    const value = props.line.values[props.pointed]
    return value === undefined ? null : value
  }
  return props.activity.pace_s_per_km
})

const speed = computed(() => pace.value === null || pace.value === 0 ? null : 3600 / pace.value)

const angle = computed(() => Math.atan(Number(slope.value)))
const degrees = computed(() => -angle.value * 180 / Math.PI)
const front = computed(() => ({
  x: PIVOT.x + DECK * Math.cos(angle.value),
  y: PIVOT.y - DECK * Math.sin(angle.value)
}))

// The slope goes on behind the treadmill, from one side of the drawing to the other.
const hill = computed(() => {
  const rise = (x: number) => (PIVOT.y + 8 - (x - PIVOT.x) * Math.tan(angle.value)).toFixed(1)
  return `M-600 ${rise(-600)} L1240 ${rise(1240)} V900 H-600 Z`
})

const beltSeconds = computed(() => speed.value === null ? 0 : BELT_MARK / (speed.value / 3.6 * METRE))
</script>

<template>
  <div class="relative overflow-hidden rounded-lg bg-elevated">
    <svg
      viewBox="0 0 640 316"
      preserveAspectRatio="xMidYMax meet"
      fill="none"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class="absolute inset-0 size-full overflow-visible"
      :style="{ '--belt': `${beltSeconds}s` }"
    >
      <path
        :d="hill"
        class="fill-(--hill)"
      />
      <rect
        x="-600"
        :y="FLOOR"
        width="1840"
        height="600"
        class="fill-(--ui-bg-elevated)"
      />
      <path
        :d="`M-600 ${FLOOR} H1240`"
        stroke-width="2"
        class="stroke-(--ui-border-accented)"
      />

      <g class="stroke-(--ui-text-highlighted)">
        <path
          :d="`M112 ${FLOOR - 6} H506 M500 ${FLOOR - 6} L528 84 M528 118 L470 128`"
          stroke-width="9"
        />
        <!-- The leg that lifts the front. -->
        <path
          :d="`M452 ${FLOOR - 6} L${front.x - 14} ${front.y + 8}`"
          stroke-width="6"
        />
        <path
          d="M506 92 L544 70"
          stroke-width="20"
        />
      </g>

      <g
        class="deck"
        :style="{ transform: `rotate(${degrees}deg)`, transformOrigin: `${PIVOT.x}px ${PIVOT.y}px` }"
      >
        <path
          :d="`M${PIVOT.x} ${PIVOT.y} h${DECK}`"
          stroke-width="20"
          class="stroke-(--ui-text-highlighted)"
        />
        <path
          :d="`M${PIVOT.x} ${PIVOT.y - 7} h${DECK}`"
          stroke-width="5"
          :stroke-dasharray="`${BELT_MARK - 14} 14`"
          stroke-linecap="butt"
          class="belt stroke-run"
          :class="{ running: pointed !== undefined && speed !== null }"
        />
        <g :style="{ transform: `rotate(${-degrees}deg)`, transformOrigin: '300px 252px' }">
          <SportFigure
            sport="Run"
            :moving="pointed !== undefined && speed !== null"
            endless
            x="218"
            y="86"
            width="184"
            height="184"
            class="text-run"
          />
        </g>
      </g>
    </svg>

    <dl class="absolute top-4 left-5 flex gap-10">
      <div
        v-if="slope !== null"
        class="flex flex-col-reverse"
      >
        <dt class="text-sm text-muted">
          {{ slope < 0 ? 'downhill' : 'uphill' }}
        </dt>
        <dd class="figure-hero text-highlighted">
          {{ Math.abs(Math.round(slope * 100)) }}<span class="figure-large">%</span>
        </dd>
      </div>
      <div
        v-if="speed !== null"
        class="flex flex-col-reverse"
      >
        <dt class="text-sm text-muted">
          {{ pointed === undefined ? 'average speed' : 'speed' }}
        </dt>
        <dd class="figure-hero text-highlighted">
          {{ speed.toFixed(1) }}<span class="figure-large"> km/h</span>
        </dd>
      </div>
    </dl>
  </div>
</template>

<style scoped>
.deck,
.deck > g {
  transform-box: view-box;
}

@media (prefers-reduced-motion: no-preference) {
  .deck,
  .deck > g {
    transition: transform 260ms ease-out;
  }

  .running {
    animation: roll var(--belt) linear infinite;
  }
}

@keyframes roll {
  to { stroke-dashoffset: 36; }
}
</style>
