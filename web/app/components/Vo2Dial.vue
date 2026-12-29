<script setup lang="ts">
const props = defineProps<{
  now: number | null
  before: number | null
  // Lowest and highest of the last 12 months.
  year: { low: number, high: number } | null
  // The lowest value for Fair, Good, Excellent and Superior.
  limits: [number, number, number, number] | null
}>()

const CENTRE = 100
const RADIUS = 88
const START_DEG = -125
const SWEEP_DEG = 250
const GAP_DEG = 3
const RATINGS = ['Poor', 'Fair', 'Good', 'Excellent', 'Superior']
// Each look has its own colours, in the styles below.
const COLOURS = RATINGS.map((_, index) => `var(--zone-${index + 1})`)
// How far the first and the last zone reach.
const OUTER_ZONE = 10

interface Zone {
  colour: string
  name: string
  from: number
  to: number
}

const pointed = ref<number>()

// With a profile the zones are ratings. Without one they are fifths of my own year.
const zones = computed(() => {
  const list: Zone[] = []
  if (props.limits !== null) {
    const edges = [props.limits[0] - OUTER_ZONE, ...props.limits, props.limits[3] + OUTER_ZONE]
    RATINGS.forEach((name, index) => {
      list.push({ colour: String(COLOURS[index]), name, from: Number(edges[index]), to: Number(edges[index + 1]) })
    })
    return list
  }
  if (props.year === null || props.year.low === props.year.high) {
    return list
  }
  const { low, high } = props.year
  const step = (high - low) / COLOURS.length
  COLOURS.forEach((colour, index) => {
    list.push({ colour, name: 'My last 12 months', from: low + index * step, to: low + (index + 1) * step })
  })
  return list
})

const activeZone = computed(() => {
  const now = props.now
  if (now === null || zones.value.length === 0) {
    return -1
  }
  const next = zones.value.findIndex(zone => now < zone.to)
  return next === -1 ? zones.value.length - 1 : next
})

const markerDegrees = computed(() => {
  const zone = zones.value[activeZone.value]
  if (props.now === null || zone === undefined) {
    return null
  }
  const share = Math.min(1, Math.max(0, (props.now - zone.from) / (zone.to - zone.from)))
  return START_DEG + (activeZone.value + share) * SWEEP_DEG / COLOURS.length
})

// The word that rates me. A zone under the pointer never replaces it.
const rating = computed(() => {
  const zone = zones.value[activeZone.value]
  return props.limits === null || zone === undefined ? '' : zone.name
})

const hint = computed(() => {
  const shown = pointed.value === undefined ? undefined : zones.value[pointed.value]
  if (pointed.value !== undefined && shown !== undefined) {
    return `${shown.name}: ${rangeText(pointed.value, shown)}`
  }
  const next = zones.value[activeZone.value + 1]
  if (rating.value !== '' && props.now !== null && next !== undefined) {
    return `${formatNumber(Math.round((next.from - props.now) * 10) / 10)} to ${next.name}`
  }
  return props.before === null ? '' : `${formatNumber(props.before)} four weeks ago`
})

function rangeText(index: number, zone: Zone): string {
  const from = formatNumber(Math.round(zone.from * 10) / 10)
  const to = formatNumber(Math.round(zone.to * 10) / 10)
  if (props.limits !== null && index === 0) {
    return `below ${to}`
  }
  if (props.limits !== null && index === COLOURS.length - 1) {
    return `${from} or more`
  }
  return `${from} to ${to}`
}

function zonePath(index: number): string {
  const size = SWEEP_DEG / COLOURS.length
  const from = START_DEG + index * size + GAP_DEG / 2
  return `M${pointAt(from)} A${RADIUS} ${RADIUS} 0 0 1 ${pointAt(from + size - GAP_DEG)}`
}

// Zero degrees is at the top.
function pointAt(degrees: number): string {
  const angle = (degrees - 90) * Math.PI / 180
  return `${CENTRE + RADIUS * Math.cos(angle)} ${CENTRE + RADIUS * Math.sin(angle)}`
}
</script>

<template>
  <section
    class="box grid place-items-center"
    aria-label="VO2 max"
  >
    <div class="dial @container relative">
      <svg
        viewBox="0 0 200 200"
        class="absolute inset-0"
        @pointerleave="pointed = undefined"
      >
        <circle
          cx="100"
          cy="100"
          r="100"
          class="fill-(--rim)"
        />
        <circle
          cx="100"
          cy="100"
          r="97"
          class="fill-(--face)"
        />
        <g
          v-for="(zone, index) in zones"
          :key="index"
          tabindex="0"
          role="img"
          :aria-label="`${zone.name}: ${rangeText(index, zone)}`"
          class="zone"
          @pointerenter="pointed = index"
          @click="pointed = index"
          @focus="pointed = index"
          @blur="pointed = undefined"
        >
          <path
            :d="zonePath(index)"
            stroke="transparent"
            stroke-width="30"
            fill="none"
          />
          <path
            :d="zonePath(index)"
            :stroke="zone.colour"
            :stroke-width="index === activeZone || index === pointed ? 14 : 5"
            fill="none"
            class="arc"
          />
        </g>
        <rect
          v-if="markerDegrees !== null"
          x="97.5"
          y="2"
          width="5"
          height="20"
          rx="1"
          stroke-width="2"
          :transform="`rotate(${markerDegrees} 100 100)`"
          class="pointer-events-none fill-(--ui-text-highlighted) stroke-(--face)"
        />
      </svg>
      <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center text-sm text-highlighted">
        <h2 class="font-sans text-sm font-medium">
          VO2 max
        </h2>
        <p class="figure-hero">
          {{ formatNumber(now) }}
        </p>
        <p
          v-if="rating !== ''"
          class="figure @[9rem]:figure-large"
        >
          {{ rating }}
        </p>
        <NuxtLink
          v-else-if="now !== null && limits === null"
          to="/settings"
          class="pointer-events-auto max-w-24 rounded-sm font-semibold text-balance underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-primary"
        >
          Add age and sex to rate it
        </NuxtLink>
        <p class="hidden text-xs text-muted @[9rem]:block">
          {{ hint }}
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* The largest circle that fits in the box. */
.box {
  container-type: size;
}

.dial {
  --face: var(--ui-bg);
  --rim: var(--ui-bg-accented);
  --zone-1: #dc3d43;
  --zone-2: #e06a1c;
  --zone-3: #2f9e50;
  --zone-4: #2a84c8;
  --zone-5: #9b4cba;
  width: min(100cqw, 100cqh);
  height: min(100cqw, 100cqh);
}

.dark .dial {
  --face: #1d1f21;
  --rim: #4a4e52;
  --zone-1: #e5484d;
  --zone-2: #f0793a;
  --zone-3: #4cb963;
  --zone-4: #3f9fe0;
  --zone-5: #b566d1;
}

.arc {
  transition: stroke-width 150ms;
}

.zone:focus {
  outline: none;
}
</style>
