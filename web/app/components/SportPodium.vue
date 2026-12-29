<script setup lang="ts">
// Each sport stands on a column as high as its number of activities.
const props = defineProps<{
  sports: SportCount[]
}>()

const { filter, address } = useActivityFilter()

const most = computed(() => Math.max(1, ...props.sports.map(entry => entry.activities)))

// The chosen sport keeps its colour, and the others step back.
function isFaded(entry: SportCount): boolean {
  if (entry.activities === 0) {
    return true
  }
  return filter.value.sport !== '' && filter.value.sport !== entry.sport
}

function columnHeight(entry: SportCount): string {
  if (entry.activities === 0) {
    return '0px'
  }
  return `max(3px, calc(var(--top) * ${entry.activities / most.value}))`
}
</script>

<template>
  <nav
    aria-label="Filter by sport"
    class="scrollbar-none overflow-x-auto [--top:3.25rem] short:[--top:1.5rem]"
  >
    <ul class="flex min-w-fit">
      <li
        v-for="entry in sports"
        :key="entry.sport"
        class="min-w-16.5 flex-1"
      >
        <!-- Choosing the same sport again shows all sports. -->
        <NuxtLink
          :to="address({ sport: entry.sport === filter.sport ? '' : entry.sport })"
          class="group block rounded-md text-center focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
          :aria-label="`${entry.sport}, ${activityCount(entry.activities)}`"
          :aria-current="entry.sport === filter.sport ? 'true' : undefined"
        >
          <span class="flex h-[calc(var(--top)+2.5rem)] flex-col items-center justify-end border-b border-accented">
            <SportFigure
              :sport="entry.sport"
              :moving="entry.sport === filter.sport"
              class="size-9 shrink-0 transition-colors"
              :class="isFaded(entry) ? 'text-dimmed group-hover:text-default' : 'text-highlighted'"
            />
            <span
              class="column mt-px w-3/5 rounded-t-sm"
              :class="isFaded(entry) ? 'bg-accented' : KIND_COLOURS[entry.kind]"
              :style="{ height: columnHeight(entry) }"
            />
          </span>
          <span
            class="mt-1 block text-sm leading-tight font-semibold tabular-nums"
            :class="isFaded(entry) ? 'text-muted' : 'text-highlighted'"
          >{{ entry.activities }}</span>
          <span
            class="block text-xs whitespace-nowrap"
            :class="isFaded(entry) ? 'text-muted' : 'text-default'"
          >{{ entry.sport }}</span>
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .column {
    transition: height 420ms cubic-bezier(0.23, 1, 0.32, 1), background-color 200ms;
  }
}
</style>
