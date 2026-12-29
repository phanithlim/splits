<script setup lang="ts">
// Every run on this route, at the moment the fastest one crosses the line. Choosing a lane chooses who to race.
const props = defineProps<{
  mine: Activity
  rivals: Activity[]
}>()

const chosen = defineModel<string>({ required: true })

// The slowest few stand at the edge, or all others would be one crowd at the line.
const EDGE_SHARE = 0.9
const ROOM = 82

const finishers = computed(() => finishOrder(props.mine, props.rivals))
const own = computed(() => finishers.value.find(finisher => finisher.activity.id === props.mine.id))
const furthest = computed(() => {
  const last = finishers.value[Math.floor((finishers.value.length - 1) * EDGE_SHARE)]
  return last === undefined || last.behind === 0 ? 1 : last.behind
})

function left(finisher: Finisher): string {
  return `${ROOM * (1 - Math.min(1, finisher.behind / furthest.value))}%`
}

function colour(finisher: Finisher): string {
  if (finisher === own.value) {
    return 'text-run'
  }
  return finisher.activity.id === chosen.value ? 'text-highlighted' : 'text-(--other)'
}

function label(finisher: Finisher): string {
  const day = formatDate(finisher.activity.date, { day: 'numeric', month: 'long', year: 'numeric' })
  return `${ordinal(finisher.place)}, ${day}, ${formatPaceOrSpeed(finisher.activity)}`
}
</script>

<template>
  <section class="flex min-h-0 flex-col gap-2">
    <div>
      <h2>Photo finish</h2>
      <p
        v-if="own !== undefined"
        class="text-sm text-muted"
      >
        This one is <span class="font-semibold text-highlighted">{{ ordinal(own.place) }} of {{ finishers.length }}</span> on this route.
        Choose another one to race it.
      </p>
    </div>
    <ol class="min-h-0 text-sm lg:scroll-panel">
      <li
        v-for="finisher in finishers"
        :key="finisher.activity.id"
      >
        <component
          :is="finisher === own ? 'div' : 'button'"
          :type="finisher === own ? undefined : 'button'"
          class="group grid w-full grid-cols-[1.5rem_5.75rem_minmax(0,1fr)_4.25rem] items-center gap-x-2 rounded-md px-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
          :class="finisher.activity.id === chosen ? 'bg-elevated' : ''"
          :aria-label="label(finisher)"
          :aria-pressed="finisher === own ? undefined : finisher.activity.id === chosen"
          @click="finisher === own ? undefined : chosen = finisher.activity.id"
        >
          <span class="text-xs text-muted tabular-nums">{{ finisher.place }}</span>
          <span
            class="whitespace-nowrap tabular-nums"
            :class="finisher === own || finisher.activity.id === chosen ? 'font-semibold text-highlighted' : 'text-muted group-hover:text-default'"
          >{{ formatDate(finisher.activity.date, { day: 'numeric', month: 'short', year: '2-digit' }) }}</span>
          <span class="lane relative h-8">
            <SportFigure
              :sport="finisher.activity.sport"
              class="absolute top-1.5 size-5 transition-colors"
              :class="colour(finisher)"
              :style="{ left: left(finisher) }"
            />
          </span>
          <span class="text-right font-medium whitespace-nowrap text-highlighted tabular-nums">{{ formatPaceOrSpeed(finisher.activity) }}</span>
        </component>
      </li>
    </ol>
  </section>
</template>

<style scoped>
/* A lane of the track, and the chequered line at its end. */
.lane {
  background:
    conic-gradient(var(--ui-text-highlighted) 25%, transparent 0 50%, var(--ui-text-highlighted) 0 75%, transparent 0) right top / 8px 8px repeat-y,
    linear-gradient(var(--ui-border), var(--ui-border)) left bottom / 100% 1px no-repeat;
}
</style>
