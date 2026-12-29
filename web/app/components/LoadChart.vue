<script setup lang="ts">
const props = defineProps<{
  days: LoadDay[]
  status: string | null
}>()

const { width, height } = useBox('box')
const pointed = ref<number>()
// Room for the dot on the last day and on the highest point.
const DOT = 7

const highest = computed(() => {
  let most = 1
  for (const day of props.days) {
    most = Math.max(most, Number(day.load_7_day), Number(day.load_6_week))
  }
  return most
})

function x(index: number): number {
  return index / Math.max(1, props.days.length - 1) * (width.value - DOT)
}

function y(load: number): number {
  return height.value - load / highest.value * (height.value - DOT)
}

// The line stops on days without a value.
function linePath(read: (day: LoadDay) => number | null): string {
  let path = ''
  let connected = false
  props.days.forEach((day, index) => {
    const load = read(day)
    if (load === null) {
      connected = false
      return
    }
    path += `${connected ? 'L' : 'M'}${x(index)} ${y(load)}`
    connected = true
  })
  return path
}

const hillPath = computed(() => {
  let path = `M0 ${height.value}`
  props.days.forEach((day, index) => {
    path += `L${x(index)} ${y(Number(day.load_6_week))}`
  })
  return `${path}L${x(props.days.length - 1)} ${height.value}Z`
})

const lastIndex = computed(() => props.days.findLastIndex(day => day.load_7_day !== null))
const shownIndex = computed(() => pointed.value === undefined ? lastIndex.value : pointed.value)
const shown = computed(() => props.days[shownIndex.value])

function point(event: PointerEvent) {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const share = (event.clientX - box.left) / box.width
  const index = Math.round(share * (props.days.length - 1))
  pointed.value = Math.min(props.days.length - 1, Math.max(0, index))
}

const months = computed(() => {
  const list: { index: number, name: string }[] = []
  props.days.forEach((day, index) => {
    if (day.date.endsWith('-01')) {
      list.push({ index, name: formatDate(day.date, { month: 'short' }) })
    }
  })
  return list
})
</script>

<template>
  <section class="flex min-h-0 flex-col">
    <div class="flex flex-wrap items-baseline justify-between gap-x-4">
      <h2>
        Training load<template v-if="status !== null">
          <span class="font-sans text-sm font-normal text-muted">, {{ status.toLowerCase() }}</span>
        </template>
      </h2>
      <p
        v-if="shown !== undefined"
        class="text-sm text-muted tabular-nums"
      >
        {{ formatDate(shown.date, { day: 'numeric', month: 'short' }) }}:
        <span class="font-semibold text-highlighted">{{ formatNumber(shown.load_7_day) }}</span>
        in 7 days, usually {{ formatNumber(shown.load_6_week) }}
      </p>
    </div>
    <p
      v-if="days.length === 0"
      class="text-sm text-muted"
    >
      COROS has no training load for the last 16 weeks.
    </p>
    <div
      ref="box"
      class="relative mt-1 min-h-0 flex-1 touch-pan-y border-b border-accented"
      role="img"
      aria-label="Training load of the last 16 weeks. The hill is the usual load of 6 weeks, the line is the load of 7 days."
      @pointermove="point"
      @pointerdown="point"
      @pointerleave="pointed = undefined"
    >
      <svg
        v-if="width > 0 && days.length > 0"
        :width="width"
        :height="height"
        fill="none"
        class="absolute inset-0"
      >
        <path
          :d="hillPath"
          class="fill-(--hill)"
        />
        <path
          :d="linePath(day => day.load_7_day)"
          stroke-width="2"
          stroke-linejoin="round"
          class="stroke-(--ui-text-highlighted)"
        />
        <template v-if="shown !== undefined && shown.load_7_day !== null">
          <line
            :x1="x(shownIndex)"
            :x2="x(shownIndex)"
            :y1="y(shown.load_7_day)"
            :y2="height"
            class="stroke-(--ui-text-dimmed)"
          />
          <circle
            :cx="x(shownIndex)"
            :cy="y(shown.load_7_day)"
            r="5"
            stroke-width="2"
            class="fill-run stroke-(--ui-bg)"
          />
        </template>
      </svg>
    </div>
    <div class="relative h-4 text-xs text-muted">
      <span
        v-for="month in months"
        :key="month.index"
        class="absolute"
        :style="{ left: `${x(month.index)}px` }"
      >
        {{ month.name }}
      </span>
    </div>
  </section>
</template>
