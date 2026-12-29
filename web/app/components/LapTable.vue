<script setup lang="ts">
const props = defineProps<{
  laps: Lap[]
  // Laps can be chosen only when there is a map or chart to show them on.
  canChoose: boolean
}>()

const chosen = defineModel<number>()

// A treadmill has no climb, and a rope no distance.
const hasDistance = computed(() => props.laps.some(lap => lap.distance_m !== null))
const hasPace = computed(() => props.laps.some(lap => lap.pace_s_per_km !== null))
const hasClimb = computed(() => props.laps.some(lap => lap.climb_m !== null))

const fastest = computed(() => {
  const paces: number[] = []
  for (const lap of props.laps) {
    if (lap.pace_s_per_km !== null && lap.pace_s_per_km > 0) {
      paces.push(lap.pace_s_per_km)
    }
  }
  return Math.min(...paces)
})

// The fastest lap fills the row, a lap at half the speed fills half.
function speedWidth(lap: Lap): string {
  if (lap.pace_s_per_km === null || lap.pace_s_per_km === 0) {
    return '0'
  }
  return `${fastest.value / lap.pace_s_per_km * 100}%`
}

function choose(index: number) {
  if (props.canChoose) {
    chosen.value = chosen.value === index ? undefined : index
  }
}
</script>

<template>
  <section>
    <h2>Laps</h2>
    <p
      v-if="hasPace"
      class="text-sm text-muted"
    >
      A longer bar is a faster lap.<template v-if="canChoose">
        Choose one to look closer.
      </template>
    </p>
    <table class="mt-2 w-full text-right text-sm whitespace-nowrap">
      <thead class="text-muted">
        <tr class="border-b border-accented">
          <th class="py-1.5 pl-2 text-left font-medium">
            Lap
          </th>
          <th
            v-if="hasDistance"
            class="py-1.5 font-medium"
          >
            km
          </th>
          <th class="py-1.5 font-medium">
            Time
          </th>
          <th
            v-if="hasPace"
            class="py-1.5 font-medium"
          >
            Pace
          </th>
          <th
            class="py-1.5 font-medium"
            :class="{ 'pr-2': !hasClimb }"
          >
            bpm
          </th>
          <th
            v-if="hasClimb"
            class="py-1.5 pr-2 font-medium"
          >
            Climb
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(lap, index) in laps"
          :key="index"
          class="lap relative border-b border-default"
          :class="[canChoose ? 'cursor-pointer hover:bg-elevated' : '', index === chosen ? 'text-highlighted' : '']"
          :style="{ '--bar': speedWidth(lap), 'animationDelay': `${Math.min(index, 20) * 30}ms`, '--bar-colour': `color-mix(in oklab, var(--run) ${index === chosen ? 45 : 18}%, transparent)` }"
          @click="choose(index)"
        >
          <td class="py-1.5 pl-2 text-left">
            <button
              v-if="canChoose"
              type="button"
              class="rounded-xs px-1 focus-visible:outline-2 focus-visible:outline-primary"
              :aria-label="`Show lap ${index + 1}`"
              :aria-pressed="index === chosen"
              @click.stop="choose(index)"
            >
              {{ index + 1 }}
            </button>
            <template v-else>
              {{ index + 1 }}
            </template>
          </td>
          <td
            v-if="hasDistance"
            class="py-1.5"
          >
            {{ lap.distance_m === null ? '—' : (lap.distance_m / 1000).toFixed(2) }}
          </td>
          <td class="py-1.5">
            {{ formatClock(lap.duration_s) }}
          </td>
          <td
            v-if="hasPace"
            class="py-1.5 font-semibold text-highlighted"
          >
            {{ formatClock(lap.pace_s_per_km) }}
          </td>
          <td
            class="py-1.5"
            :class="{ 'pr-2': !hasClimb }"
          >
            {{ formatNumber(lap.avg_hr) }}
          </td>
          <td
            v-if="hasClimb"
            class="py-1.5 pr-2"
          >
            {{ formatNumber(lap.climb_m, 'm') }}
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<style scoped>
.lap {
  background-image: linear-gradient(var(--bar-colour), var(--bar-colour));
  background-repeat: no-repeat;
  background-size: var(--bar) calc(100% - 4px);
  background-position: 0 50%;
  transition: background-color 150ms;
}

@media (prefers-reduced-motion: no-preference) {
  .lap {
    animation: speed 600ms cubic-bezier(0.23, 1, 0.32, 1) backwards;
  }
}

@keyframes speed {
  from { background-size: 0 calc(100% - 4px); }
}
</style>
