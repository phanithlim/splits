<script setup lang="ts">
// The training time of the year as one relay. The more time a sport took, the longer its leg.
const props = defineProps<{
  totals: SportYear
}>()

// A shorter leg has no room for its name.
const SMALLEST_SHARE = 0.09
const MOST_LEGS = 5

const legs = computed(() => props.totals.sports.filter((sport, index) => {
  return index < MOST_LEGS && sport.hours / props.totals.hours >= SMALLEST_SHARE
}))
const others = computed(() => props.totals.sports.slice(legs.value.length))
const otherHours = computed(() => others.value.reduce((sum, sport) => sum + sport.hours, 0))
const otherName = computed(() => {
  const [first] = others.value
  return first !== undefined && others.value.length === 1 ? first.sport : `${others.value.length} more`
})
</script>

<template>
  <section>
    <h2 class="flex items-baseline gap-2">
      Relay
      <span class="font-sans text-sm font-normal text-muted">{{ formatNumber(totals.hours, 'hours') }}, one leg per sport</span>
    </h2>
    <ol class="mt-1 flex gap-0.5">
      <li
        v-for="leg in legs"
        :key="leg.sport"
        class="group min-w-0"
        :style="{ flex: `${leg.hours} 1 0` }"
      >
        <SportFigure
          :sport="leg.sport"
          class="ml-auto size-11 text-highlighted"
        />
        <span
          class="block h-4 grow-in"
          :class="KIND_COLOURS[leg.kind]"
        />
        <p class="mt-1 truncate text-sm">
          {{ leg.sport }}
        </p>
        <p class="text-xs text-muted tabular-nums">
          {{ formatNumber(leg.hours, 'h') }}
        </p>
      </li>
      <li
        v-if="others.length > 0"
        class="group min-w-20"
        :style="{ flex: `${otherHours} 1 0` }"
      >
        <span class="flex h-11 justify-end">
          <SportFigure
            v-for="sport in others.slice(0, 2)"
            :key="sport.sport"
            :sport="sport.sport"
            class="size-11 text-highlighted"
          />
        </span>
        <span class="block h-4 grow-in bg-accented" />
        <p
          class="mt-1 truncate text-sm"
          :title="others.map(sport => `${sport.sport} ${sport.hours} h`).join(', ')"
        >
          {{ otherName }}
        </p>
        <p class="text-xs text-muted tabular-nums">
          {{ formatNumber(Math.round(otherHours * 10) / 10, 'h') }}
        </p>
      </li>
    </ol>
  </section>
</template>
