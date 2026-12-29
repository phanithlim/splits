<script setup lang="ts">
// Each month is a string of beads. The more I trained that day, the larger its bead.
const props = defineProps<{
  year: number
  today: string
  activities: Activity[]
  // Days to point out, like those of the longest streak.
  marked?: DayRange
}>()

const HOUR = 3600
const DAYS = 31
const DAY_NUMBERS = [1, 5, 10, 15, 20, 25, 30]
// Room for the names of the months, the numbers of the days and the hours.
const LEFT = 38
const TOP = 20
const RIGHT = 48
const BAR = 56
const WIDE = 640

const { width, height } = useBox('box')
const opened = useOpened()
const pointed = ref('')
// On a touch screen the first touch shows a day, and the second one opens it.
let canOpen = true

const barWidth = computed(() => width.value < WIDE ? 0 : BAR)
const cellWidth = computed(() => (width.value - LEFT - RIGHT - barWidth.value) / DAYS)
const cellHeight = computed(() => (height.value - TOP) / 12)
// Small enough that a long day stays clear of the day beside it.
const largest = computed(() => Math.max(2, Math.min(cellHeight.value * 0.46, cellWidth.value * 0.58)))

const dates = computed(() => byDate(props.activities))
const months = computed(() => yearMonths(props.year, dates.value))
const longestDay = computed(() => Math.max(HOUR, ...months.value.flatMap(month => month.days.map(day => day.seconds))))
const fullestMonth = computed(() => Math.max(1, ...months.value.map(month => month.seconds)))
const keyHours = computed(() => longestDay.value >= 2 * HOUR ? [0.5, 1, 2] : [0.5, 1])

function dayX(number: number): number {
  return LEFT + (number - 0.5) * cellWidth.value
}

function monthY(index: number): number {
  return TOP + (index + 0.5) * cellHeight.value
}

function radius(seconds: number): number {
  return Math.max(2.5, Math.sqrt(seconds / longestDay.value) * largest.value)
}

function isMarked(date: string): boolean {
  return props.marked !== undefined && date >= props.marked.from && date <= props.marked.until
}

const rows = computed(() => months.value.map((month, index) => {
  const marked = month.days.filter(day => isMarked(day.date)).map(day => dayX(Number(day.date.slice(8))))
  return {
    ...month,
    y: monthY(index),
    // The string ends today.
    end: month.days.filter(day => day.date <= props.today).length,
    // The part of the string between the first and the last marked day.
    markedPart: marked.length === 0 ? '' : `M${marked[0]} 0H${marked[marked.length - 1]}`
  }
}))

const pointedActivities = computed(() => {
  const list = dates.value.get(pointed.value)
  return list === undefined ? [] : list
})

const note = computed(() => {
  const index = Number(pointed.value.slice(5, 7)) - 1
  const seconds = pointedActivities.value.reduce((sum, activity) => sum + activity.duration_s, 0)
  const room = radius(seconds) + 10
  const isBelow = index < 2
  return {
    x: Math.min(width.value - 90, Math.max(90, dayX(Number(pointed.value.slice(8))))),
    y: monthY(index) + (isBelow ? room : -room),
    isBelow
  }
})

const pointedText = computed(() => {
  if (pointed.value === '') {
    return ''
  }
  const names = pointedActivities.value.map(activity => `${activity.sport} ${activityAmount(activity)}`)
  return `${formatDate(pointed.value, { day: 'numeric', month: 'long' })}: ${names.length === 0 ? 'rest' : names.join(', ')}`
})

function point(event: PointerEvent) {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const month = months.value[Math.floor((event.clientY - box.top - TOP) / cellHeight.value)]
  const day = month === undefined ? undefined : month.days[Math.floor((event.clientX - box.left - LEFT) / cellWidth.value)]
  pointed.value = day === undefined ? '' : day.date
}

function press(event: PointerEvent) {
  const before = pointed.value
  point(event)
  canOpen = event.pointerType !== 'touch' || before === pointed.value
}

function leave(event: PointerEvent) {
  if (event.pointerType !== 'touch') {
    pointed.value = ''
  }
}

function step(count: number) {
  const next = pointed.value === '' ? `${props.year}-01-01` : addDays(pointed.value, count)
  if (next.startsWith(String(props.year))) {
    pointed.value = next
  }
}

// Opens the longest activity of the day.
async function open() {
  if (pointedActivities.value.length === 0) {
    return
  }
  const first = pointedActivities.value.reduce((one, other) => other.duration_s > one.duration_s ? other : one)
  opened.value = first
  await navigateTo(`/activities/${first.id}`)
}

async function click() {
  if (canOpen) {
    await open()
  }
}
</script>

<template>
  <section class="flex min-h-0 flex-col gap-2">
    <div class="flex items-center justify-between gap-4">
      <h2>Every day</h2>
      <!-- How large a bead is for some lengths. -->
      <p class="flex items-center gap-3 text-xs text-muted">
        <span
          v-for="hours in keyHours"
          :key="hours"
          class="flex items-center gap-1.5"
        >
          <span
            class="rounded-full bg-(--ui-text-dimmed)"
            :style="{ width: `${radius(hours * HOUR) * 2}px`, height: `${radius(hours * HOUR) * 2}px` }"
          />
          {{ formatDuration(hours * HOUR) }}
        </span>
      </p>
    </div>
    <div
      ref="box"
      class="relative min-h-0 flex-1 touch-pan-y rounded-sm focus-visible:outline-2 focus-visible:outline-primary"
      :class="{ 'cursor-pointer': pointedActivities.length > 0 }"
      tabindex="0"
      role="application"
      :aria-label="`Every day of ${year}. Use the arrow keys to move, and Enter to open an activity. ${pointedText}`"
      @pointermove="point"
      @pointerdown="press"
      @pointerleave="leave"
      @blur="pointed = ''"
      @click="click"
      @keydown.enter="open"
      @keydown.right.prevent="step(1)"
      @keydown.left.prevent="step(-1)"
      @keydown.down.prevent="step(7)"
      @keydown.up.prevent="step(-7)"
    >
      <svg
        v-if="width > 0"
        :width="width"
        :height="height"
        class="absolute inset-0 overflow-visible text-xs tabular-nums"
        aria-hidden="true"
      >
        <text
          v-for="number in DAY_NUMBERS"
          :key="number"
          :x="dayX(number)"
          y="10"
          text-anchor="middle"
          :class="Number(pointed.slice(8)) === number ? 'fill-(--ui-text-highlighted) font-semibold' : 'fill-(--ui-text-dimmed)'"
        >{{ number }}</text>
        <g
          v-for="(month, index) in rows"
          :key="month.month"
          class="month"
          :style="{ animationDelay: `${index * 45}ms` }"
          :transform="`translate(0 ${month.y})`"
        >
          <text
            dominant-baseline="central"
            :class="pointed.startsWith(month.month) ? 'fill-(--ui-text-highlighted) font-semibold' : 'fill-(--ui-text-muted)'"
          >{{ month.name }}</text>
          <path
            v-if="month.end > 0"
            :d="`M${dayX(1)} 0H${dayX(month.end)}`"
            stroke-width="1.5"
            class="stroke-(--ui-border)"
          />
          <path
            v-if="month.markedPart !== ''"
            :d="month.markedPart"
            stroke-width="3"
            stroke-linecap="round"
            class="stroke-(--ui-text-highlighted)"
          />
          <g
            v-for="(day, place) in month.days"
            :key="day.date"
            :transform="`translate(${dayX(place + 1)} 0)`"
          >
            <circle
              v-if="day.seconds === 0"
              :r="day.date > today ? 1 : 2"
              class="fill-(--ui-border-accented)"
            />
            <DayBead
              v-else
              :day="day"
              :r="radius(day.seconds)"
              class="bead"
              :class="{ 'opacity-20': marked !== undefined && !isMarked(day.date), 'pointed': day.date === pointed }"
            />
          </g>
          <template v-if="month.seconds > 0">
            <rect
              v-if="barWidth > 0"
              :x="width - RIGHT - BAR + 12"
              y="-3"
              :width="month.seconds / fullestMonth * (BAR - 12)"
              height="6"
              rx="3"
              class="fill-(--ui-border-accented)"
            />
            <text
              :x="width"
              text-anchor="end"
              dominant-baseline="central"
              class="fill-(--ui-text)"
            >{{ formatNumber(Math.round(month.seconds / HOUR * 10) / 10, 'h') }}</text>
          </template>
        </g>
      </svg>

      <DayNote
        v-if="pointed !== ''"
        :date="pointed"
        :activities="pointedActivities"
        :is-future="pointed > today"
        :style="{ left: `${note.x}px`, top: `${note.y}px`, transform: `translate(-50%, ${note.isBelow ? '0' : '-100%'})` }"
      />
    </div>
  </section>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .bead {
    transition: transform 160ms cubic-bezier(0.3, 1.4, 0.5, 1), opacity 160ms;
  }

  /* The beads slide onto their strings, month by month. */
  .month {
    animation: thread 520ms cubic-bezier(0.23, 1, 0.32, 1) backwards;
  }
}

.pointed {
  transform: scale(1.3);
}

@keyframes thread {
  from {
    opacity: 0;
    translate: -2rem;
  }
}
</style>
