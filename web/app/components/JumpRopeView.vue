<script setup lang="ts">
// Every jump is an arc. A row is as long as the best series without a stop.
const props = defineProps<{
  jumps: number
  metrics: Metric[]
}>()

const MOST_ROWS = 14
const SMALLEST_ARC = 7
// The free part between two arcs.
const GAP = 0.18

const { width, height } = useBox('box')
const longest = computed(() => metricNumber(props.metrics, 'Max Continuous Jumps'))
const turns = computed(() => metricNumber(props.metrics, 'Average Rope Speed'))
const beat = computed(() => turns.value === null || turns.value === 0 ? 0.6 : 60 / turns.value)

const counting = ref(false)
const counted = ref(0)
let timer = 0

const perRow = computed(() => {
  const series = longest.value === null || longest.value === 0 ? 50 : longest.value
  // Short series would give too many rows, so then a row holds a few of them.
  const row = series * Math.ceil(props.jumps / series / MOST_ROWS)
  return Math.max(1, Math.min(row, Math.floor(width.value / SMALLEST_ARC), props.jumps))
})
const rows = computed(() => Math.ceil(props.jumps / perRow.value))

// Arcs from one jump up to another, not included.
function arcs(from: number, to: number): string {
  const wide = width.value / perRow.value
  const high = height.value / rows.value
  const rise = Math.min(high * 0.72, wide * 1.6)
  let path = ''
  for (let jump = from; jump < to; jump++) {
    const left = (jump % perRow.value + GAP / 2) * wide
    const ground = (Math.floor(jump / perRow.value) + 1) * high - 2
    path += `M${left.toFixed(1)} ${ground.toFixed(1)}q${(wide * (1 - GAP) / 2).toFixed(1)} ${(-2 * rise).toFixed(1)} ${(wide * (1 - GAP)).toFixed(1)} 0`
  }
  return path
}

// While it counts, the arcs follow the jumps. Otherwise the best series is coloured.
const strong = computed(() => counting.value ? counted.value : Number(longest.value))

function stop() {
  counting.value = false
  clearInterval(timer)
}

function toggle() {
  if (counting.value) {
    stop()
    return
  }
  counted.value = 0
  counting.value = true
  timer = window.setInterval(() => {
    counted.value++
    if (counted.value >= props.jumps) {
      stop()
    }
  }, beat.value * 1000)
}

onBeforeUnmount(stop)
</script>

<template>
  <div
    class="flex flex-col gap-6"
    :style="{ '--beat': `${beat}s` }"
  >
    <div class="relative flex h-88 flex-col overflow-hidden rounded-lg bg-elevated lg:h-auto lg:min-h-0 lg:flex-1">
      <!-- It shows the rhythm for a moment when the page opens, and goes on while it counts. -->
      <div class="mt-24 min-h-0 flex-1 sm:mt-6">
        <SportFigure
          sport="Jump Rope"
          moving
          :endless="counting"
          class="hop mx-auto h-full text-run"
          :class="{ counting }"
        />
      </div>
      <div class="grid h-14 shrink-0 place-items-center border-t-2 border-accented">
        <UButton
          color="neutral"
          variant="outline"
          :icon="counting ? 'i-lucide-pause' : 'i-lucide-play'"
          @click="toggle"
        >
          <span class="tabular-nums">{{ counting ? `Jump ${counted + 1}` : 'Jump at my speed' }}</span>
        </UButton>
      </div>
      <dl
        v-if="turns !== null && turns > 0"
        class="absolute inset-x-5 top-4 flex justify-between"
      >
        <div class="flex flex-col-reverse">
          <dt class="text-sm text-muted">
            turns a minute
          </dt>
          <dd class="figure-hero text-highlighted">
            {{ formatNumber(turns) }}
          </dd>
        </div>
        <div class="flex flex-col-reverse text-right">
          <dt class="text-sm text-muted">
            for all jumps at that speed
          </dt>
          <dd class="figure-hero text-highlighted">
            {{ formatClock(Math.round(jumps * beat)) }}
          </dd>
        </div>
      </dl>
    </div>

    <section class="flex flex-col gap-2 lg:min-h-0 lg:flex-1">
      <div class="flex items-baseline justify-between gap-4">
        <h2>Every jump</h2>
        <p
          v-if="longest !== null && !counting"
          class="flex items-center gap-2 text-sm text-muted"
        >
          <span class="size-2.5 rounded-full bg-run" />
          <span><span class="font-semibold text-highlighted">{{ longest }}</span> without a stop</span>
        </p>
      </div>
      <div
        ref="box"
        class="relative h-52 lg:h-auto lg:min-h-0 lg:flex-1"
      >
        <svg
          v-if="width > 0"
          :width="width"
          :height="height"
          fill="none"
          stroke-width="2"
          stroke-linecap="round"
          class="absolute inset-0"
          aria-hidden="true"
        >
          <path
            :d="arcs(strong, jumps)"
            class="stroke-(--ui-border-accented)"
          />
          <path
            :d="arcs(0, strong)"
            class="stroke-run"
          />
        </svg>
      </div>
    </section>
  </div>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .hop {
    animation: hop var(--beat) ease-in-out 6;
  }

  .hop.counting {
    animation-iteration-count: infinite;
  }
}

/* The rope is under the feet at the start of each turn. */
@keyframes hop {
  0%,
  100% { transform: translateY(-7%); }
  50% { transform: none; }
}
</style>
