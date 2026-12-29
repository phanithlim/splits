<script setup lang="ts">
// Each set is a block: as wide as its reps and as high as its weight, so its area is what I lifted.
const props = defineProps<{
  sets: StrengthSet[]
  // The widest exercise of the workout fills the row.
  mostReps: number
}>()

const LOWEST_REM = 0.5
const HIGHEST_REM = 3.5

interface Group {
  weight: number | null
  sets: { set: StrengthSet, number: number }[]
}

const heaviest = computed(() => Math.max(0, ...props.sets.map(set => Number(set.weight_kg))))

// Sets in a row with the same weight share one label.
const groups = computed(() => {
  const list: Group[] = []
  props.sets.forEach((set, index) => {
    let group = list[list.length - 1]
    if (group === undefined || group.weight !== set.weight_kg) {
      group = { weight: set.weight_kg, sets: [] }
      list.push(group)
    }
    group.sets.push({ set, number: index + 1 })
  })
  return list
})

function groupWidth(group: Group): number {
  return group.sets.reduce((sum, entry) => sum + setWidth(entry.set), 0)
}

function blockHeight(set: StrengthSet): string {
  if (set.weight_kg === null || heaviest.value === 0) {
    return `${LOWEST_REM}rem`
  }
  return `${Math.max(LOWEST_REM, HIGHEST_REM * set.weight_kg / heaviest.value)}rem`
}

function describe(set: StrengthSet, number: number): string {
  const amount = set.reps === null ? formatDuration(set.duration_s) : plural(set.reps, 'rep')
  const weight = set.weight_kg === null ? '' : ` with ${formatNumber(set.weight_kg, 'kg')}`
  return `Set ${number}: ${amount}${weight}`
}
</script>

<template>
  <div
    class="flex items-end gap-1.5"
    :style="{ width: `${totalWidth(sets) / mostReps * 100}%` }"
  >
    <div
      v-for="(group, index) in groups"
      :key="index"
      :style="{ flex: `${groupWidth(group)} 1 0` }"
    >
      <ol class="flex items-end gap-0.5">
        <li
          v-for="{ set, number } in group.sets"
          :key="number"
          class="min-w-5.5"
          :style="{ flex: `${setWidth(set)} 1 0` }"
          :title="describe(set, number)"
        >
          <span class="block text-center text-xs leading-tight font-semibold text-highlighted tabular-nums">
            {{ set.reps === null ? formatClock(set.duration_s) : set.reps }}
          </span>
          <span
            class="block mt-0.5 rounded-xs block-in"
            :class="set.weight_kg === null ? 'ring-2 ring-strength ring-inset' : 'reps bg-strength'"
            :style="{ 'height': blockHeight(set), 'animationDelay': `${number * 50}ms`, '--reps': setWidth(set) }"
          />
        </li>
      </ol>
      <p class="mt-1 h-4 text-center text-xs leading-tight whitespace-nowrap text-muted tabular-nums">
        {{ group.weight === null ? '' : formatNumber(group.weight) }}
      </p>
    </div>
  </div>
</template>

<style scoped>
/* A thin line for every rep, so they can be counted. */
.reps {
  background-image: linear-gradient(to left, color-mix(in oklab, var(--ui-bg) 45%, transparent) 1px, transparent 1px);
  background-size: calc(100% / var(--reps)) 100%;
}

/* The blocks grow from the floor, one after the other. */
@media (prefers-reduced-motion: no-preference) {
  .block-in {
    animation: rise 380ms cubic-bezier(0.23, 1, 0.32, 1) backwards;
    transform-origin: bottom;
  }
}

@keyframes rise {
  from { transform: scaleY(0); }
}
</style>
