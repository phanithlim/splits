<script setup lang="ts">
const props = defineProps<{
  today: string
  month: RunMonth
  // Only for the sentence that compares the two.
  monthBefore?: RunMonth
  activities: Activity[]
}>()

const HOUR_S = 60 * 60
const LAP_HOURS = [1, 2, 3, 4, 6, 8, 10, 12, 16, 24, 36, 48, 168]
// The end of a lap stays free for the names of the weeks.
const FULL_LAP = 0.86
const LANE_GAP = 2
// Shorter months keep lanes of the same width.
const USUAL_LANES = 5

interface Week {
  from: string
  until: string
  activities: Activity[]
  seconds: number
}

interface Part {
  activity: Activity
  from: number
  length: number
}

interface Lane extends Week {
  path: string
  labelY: number
  parts: Part[]
}

const { width, height } = useBox('box')
const pointed = ref('')
const chosen = ref('')
const pointedActivity = ref('')

const start = computed(() => monthStart(props.today, props.month.month))

watch(start, () => {
  pointed.value = ''
  chosen.value = ''
  pointedActivity.value = ''
})

// Weeks run from Monday to Sunday, cut off where the month begins and ends.
const weeks = computed(() => {
  const list: Week[] = []
  const nextMonth = addDays(start.value, 32).slice(0, 7)
  const last = addDays(`${nextMonth}-01`, -1)
  let from = start.value
  while (from <= last) {
    const weekday = new Date(`${from}T00:00:00Z`).getUTCDay()
    const sunday = addDays(from, (7 - weekday) % 7)
    const until = sunday < last ? sunday : last
    const activities = props.activities.filter(activity => activity.date >= from && activity.date <= until).reverse()
    list.push({ from, until, activities, seconds: sumSeconds(activities) })
    from = addDays(until, 1)
  }
  return list
})

// All lanes together. They get slimmer first, so the text keeps its room.
const band = computed(() => Math.min(168, Math.max(70, (Math.min(width.value, height.value) - 150) * 0.35)))
const laneWidth = computed(() => band.value / Math.max(USUAL_LANES, weeks.value.length))
// The bottom keeps a straight piece for the start line, also when the track is narrow.
const corner = computed(() => Math.min(height.value / 2, (width.value - 90) / 2))
const startX = computed(() => width.value - corner.value)
const infield = computed(() => band.value + 4)
// A small phone has room for the main figure only.
const isLow = computed(() => height.value - infield.value * 2 < 150)

const lapHours = computed(() => {
  const longest = Math.max(...weeks.value.map(week => week.seconds))
  return Number(LAP_HOURS.find(hours => longest <= hours * HOUR_S))
})

// The first week runs in the inside lane.
const lanes = computed(() => weeks.value.map((week, index): Lane => {
  const inset = laneWidth.value * (weeks.value.length - index - 0.5)
  const parts: Part[] = []
  let from = 0
  for (const activity of week.activities) {
    const length = activity.duration_s / (lapHours.value * HOUR_S) * FULL_LAP
    parts.push({ activity, from, length })
    from += length
  }
  return { ...week, path: lapPath(inset), labelY: height.value - inset, parts }
}))

// One lap against the clock, from the start line back to it.
function lapPath(inset: number): string {
  const right = width.value - inset
  const bottom = height.value - inset
  const bend = corner.value - inset
  const arc = `A${bend} ${bend} 0 0 0`
  return `M${startX.value} ${bottom}`
    + `${arc} ${right} ${height.value - corner.value} V${corner.value}`
    + `${arc} ${startX.value} ${inset} H${corner.value}`
    + `${arc} ${inset} ${corner.value} V${height.value - corner.value}`
    + `${arc} ${corner.value} ${bottom} Z`
}

// A chosen week stays, so its links can be reached across the other lanes.
const shownFrom = computed(() => chosen.value === '' ? pointed.value : chosen.value)
const shownWeek = computed(() => weeks.value.find(week => week.from === shownFrom.value))

function choose(from: string) {
  chosen.value = chosen.value === from ? '' : from
}

function isFaded(lane: Lane, part: Part): boolean {
  if (shownFrom.value === '') {
    return false
  }
  if (lane.from !== shownFrom.value) {
    return true
  }
  return pointedActivity.value !== '' && part.activity.id !== pointedActivity.value
}

function sumSeconds(activities: Activity[]): number {
  return activities.reduce((sum, activity) => sum + activity.duration_s, 0)
}

function dayNumbers(week: Week): string {
  const from = Number(week.from.slice(8))
  const until = Number(week.until.slice(8))
  return from === until ? String(from) : `${from}–${until}`
}

const monthName = computed(() => formatDate(start.value, { month: 'long' }))

function weekText(week: Week): string {
  if (week.activities.length === 1) {
    return `1 activity, ${formatDuration(week.seconds)}`
  }
  if (week.activities.length > 1) {
    return `${week.activities.length} activities, ${formatDuration(week.seconds)}`
  }
  if (week.from > props.today) {
    return 'Still to come'
  }
  return week.until >= props.today ? 'Nothing yet' : 'No activities'
}

const kinds = computed(() => {
  const list: { kind: Kind, text: string }[] = []
  const runs = props.activities.filter(activity => activity.kind === 'run').length
  const strength = props.activities.filter(activity => activity.kind === 'strength').length
  const other = props.activities.length - runs - strength
  if (runs > 0) {
    list.push({ kind: 'run', text: plural(runs, 'run') })
  }
  if (strength > 0) {
    list.push({ kind: 'strength', text: `${strength} strength` })
  }
  if (other > 0) {
    list.push({ kind: 'other', text: `${other} other` })
  }
  return list
})
</script>

<template>
  <div
    ref="box"
    class="relative"
    @pointerleave="pointed = ''"
  >
    <svg
      v-if="width > 0"
      :width="width"
      :height="height"
      fill="none"
      aria-hidden="true"
      class="absolute inset-0"
    >
      <g
        v-for="lane in lanes"
        :key="lane.from"
      >
        <path
          :d="lane.path"
          :stroke-width="laneWidth - LANE_GAP"
          class="transition-[stroke] duration-150"
          :class="lane.from === shownFrom ? 'stroke-(--ui-bg-accented)' : 'stroke-(--lane)'"
        />
        <path
          v-for="part in lane.parts"
          :key="part.activity.id"
          :d="lane.path"
          pathLength="1"
          :stroke-width="laneWidth - LANE_GAP"
          :stroke-dasharray="`${Math.max(part.length - 0.002, 0.003)} 2`"
          :stroke-dashoffset="-part.from"
          class="lap transition-opacity duration-150"
          :class="[KIND_STROKES[part.activity.kind], { 'opacity-35': isFaded(lane, part) }]"
        />
        <path
          :d="lane.path"
          :stroke-width="laneWidth"
          class="cursor-pointer stroke-transparent"
          pointer-events="stroke"
          @pointerenter="pointed = lane.from"
          @click="choose(lane.from)"
        />
      </g>
      <line
        :x1="startX"
        :x2="startX"
        :y1="height - laneWidth * lanes.length"
        :y2="height"
        stroke-width="3"
        class="stroke-(--ui-text-highlighted)"
      />
    </svg>

    <button
      v-for="lane in lanes"
      :key="lane.from"
      type="button"
      class="absolute flex -translate-x-full -translate-y-1/2 items-center rounded-xs px-1.5 text-xs leading-none whitespace-nowrap tabular-nums focus-visible:outline-2 focus-visible:outline-primary"
      :class="today >= lane.from && today <= lane.until ? 'font-bold text-highlighted' : 'text-muted'"
      :style="{ left: `${startX - 3}px`, top: `${lane.labelY}px`, height: `${laneWidth}px` }"
      :aria-label="`${dayNumbers(lane)} ${monthName}: ${weekText(lane)}`"
      :aria-pressed="lane.from === chosen"
      @pointerenter="pointed = lane.from"
      @focus="pointed = lane.from"
      @blur="pointed = ''"
      @click="choose(lane.from)"
    >
      {{ dayNumbers(lane) }}
    </button>

    <div
      class="@container absolute flex flex-col items-center justify-center text-center"
      :style="{ inset: `${infield}px` }"
      @pointerenter="pointed = ''"
      @click="chosen = ''"
    >
      <template v-if="shownWeek !== undefined">
        <p class="shrink-0 text-sm font-semibold text-highlighted">
          {{ dayNumbers(shownWeek) }} {{ monthName }}
        </p>
        <p class="shrink-0 text-sm text-muted">
          {{ weekText(shownWeek) }}
        </p>
        <WeekActivities
          v-if="shownWeek.activities.length > 0"
          v-model="pointedActivity"
          :activities="shownWeek.activities"
          class="mt-1 min-h-0 w-full max-w-md overflow-y-auto"
        />
      </template>

      <template v-else>
        <h1 class="font-sans text-sm font-medium text-muted">
          {{ monthName }}
        </h1>
        <p class="figure-large">
          <span :class="{ 'figure-hero': !isLow }">{{ month.distance_km.toFixed(1) }}</span> km
        </p>
        <ul
          v-if="!isLow"
          class="mt-1 flex flex-wrap justify-center gap-x-4 text-sm"
        >
          <li
            v-for="entry in kinds"
            :key="entry.kind"
            class="flex items-center gap-1.5"
          >
            <span
              class="size-2.5 rounded-full"
              :class="KIND_COLOURS[entry.kind]"
            />
            {{ entry.text }}
          </li>
          <li v-if="activities.length > 0">
            {{ formatDuration(sumSeconds(activities)) }}
          </li>
        </ul>
        <p
          v-if="!isLow"
          class="mt-1 text-sm text-pretty text-muted short:hidden"
        >
          <template v-if="monthBefore !== undefined">
            {{ formatKm(monthBefore.distance_km * 1000) }} the month before.
          </template>
          One lap is {{ plural(lapHours, 'hour') }}.
        </p>
      </template>
    </div>
  </div>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .lap {
    transition: stroke-dasharray 500ms cubic-bezier(0.23, 1, 0.32, 1), opacity 150ms;
    animation: run 700ms cubic-bezier(0.23, 1, 0.32, 1) backwards;
  }
}

@keyframes run {
  from { stroke-dasharray: 0 2; }
}
</style>
