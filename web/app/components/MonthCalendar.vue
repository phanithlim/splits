<script setup lang="ts">
// One row for each year. The more training time a month has, the darker it is.
const props = defineProps<{
  months: MonthTotal[]
  // Newest first.
  years: number[]
  // The colour of the chosen sport.
  colour: string
}>()

// The month under the pointer, like 2026-12.
const pointed = defineModel<string>('pointed')
const { filter, address } = useActivityFilter()

const INITIALS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']

const most = computed(() => Math.max(1, ...props.months.map(month => month.duration_s)))

const rows = computed(() => props.years.map((year) => {
  const cells = INITIALS.map((_, index) => {
    const name = `${year}-${String(index + 1).padStart(2, '0')}`
    return { month: String(index + 1), total: props.months.find(month => month.month === name) }
  })
  return { year: String(year), cells }
}))

function isChosen(year: string, month: string): boolean {
  return filter.value.year === year && filter.value.month === month
}

function isFaded(year: string, month: string): boolean {
  if (filter.value.year === '') {
    return false
  }
  if (filter.value.year !== year) {
    return true
  }
  return filter.value.month !== '' && filter.value.month !== month
}

// Choosing the same dates again shows all of them.
function datesAddress(year: string, month: string) {
  return isChosen(year, month) ? address({ year: '', month: '' }) : address({ year, month })
}

function shade(total: MonthTotal): string {
  const share = 22 + 78 * total.duration_s / most.value
  return `color-mix(in oklab, ${props.colour} ${share}%, var(--ui-bg))`
}
</script>

<template>
  <nav
    aria-label="Filter by month"
    class="grid grid-cols-[3rem_repeat(12,minmax(0,1fr))] gap-0.5 text-xs text-muted"
    @pointerleave="pointed = undefined"
  >
    <span />
    <span
      v-for="(initial, index) in INITIALS"
      :key="index"
      class="text-center leading-tight"
      aria-hidden="true"
    >{{ initial }}</span>
    <template
      v-for="row in rows"
      :key="row.year"
    >
      <NuxtLink
        :to="datesAddress(row.year, '')"
        class="self-center rounded-sm text-sm tabular-nums transition-colors hover:text-highlighted focus-visible:outline-2 focus-visible:outline-primary"
        :class="{ 'font-semibold text-highlighted': filter.year === row.year }"
        :aria-current="isChosen(row.year, '') ? 'true' : undefined"
        @pointerenter="pointed = undefined"
      >
        {{ row.year }}
      </NuxtLink>
      <template
        v-for="cell in row.cells"
        :key="cell.month"
      >
        <NuxtLink
          v-if="cell.total !== undefined"
          :to="datesAddress(row.year, cell.month)"
          class="cell h-6 rounded-sm hover:outline-2 hover:outline-(--ui-text-highlighted) focus-visible:outline-2 focus-visible:outline-primary short:h-5"
          :class="{
            'opacity-40': isFaded(row.year, cell.month),
            'outline-2 outline-(--ui-text-highlighted)': isChosen(row.year, cell.month)
          }"
          :style="{ background: shade(cell.total) }"
          :aria-label="`${monthName(cell.total.month)}: ${activityTotals(cell.total)}`"
          :aria-current="isChosen(row.year, cell.month) ? 'true' : undefined"
          @pointerenter="pointed = cell.total.month"
          @focus="pointed = cell.total.month"
          @blur="pointed = undefined"
        />
        <span
          v-else
          class="h-6 rounded-sm bg-elevated short:h-5"
        />
      </template>
    </template>
  </nav>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .cell {
    transition: background-color 300ms, opacity 200ms;
  }
}
</style>
