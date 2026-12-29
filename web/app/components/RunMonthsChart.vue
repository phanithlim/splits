<script setup lang="ts">
const props = defineProps<{
  today: string
  // From January to this month.
  months: RunMonth[]
}>()

// The month that the page shows.
const selected = defineModel<number>({ required: true })

const YEAR_MONTHS = 12
const PACE_STEPS_S = [15, 30, 60, 120]
const MOST_STEPS = 3

const pointed = ref<number>()

const farthest = computed(() => Math.max(1, ...props.months.map(month => month.distance_km)))

// Pace lines on round values, like 6:00 and 7:00, and never more than fit.
const paceLines = computed(() => {
  const paces: number[] = []
  for (const month of props.months) {
    if (month.pace_s_per_km !== null) {
      paces.push(month.pace_s_per_km)
    }
  }
  let lines: number[] = []
  for (const step of PACE_STEPS_S) {
    lines = linesBetween(Math.min(...paces), Math.max(...paces), step)
    if (lines.length <= MOST_STEPS + 1) {
      break
    }
  }
  return lines
})

function linesBetween(fastest: number, slowest: number, step: number): number[] {
  const lines: number[] = []
  const last = Math.ceil((slowest + 1) / step) * step
  for (let pace = Math.floor((fastest - 1) / step) * step; pace <= last; pace += step) {
    lines.push(pace)
  }
  return lines
}

// A faster pace is a smaller number, but belongs higher up.
function paceY(pace: number): number {
  const top = Number(paceLines.value[0])
  const bottom = Number(paceLines.value[paceLines.value.length - 1])
  return (pace - top) / (bottom - top) * 100
}

function monthX(month: number): number {
  return (month - 0.5) / YEAR_MONTHS * 100
}

// The line stops where a month has no run.
const linePath = computed(() => {
  let path = ''
  let connected = false
  for (const month of props.months) {
    if (month.pace_s_per_km === null) {
      connected = false
      continue
    }
    path += `${connected ? 'L' : 'M'}${monthX(month.month)} ${paceY(month.pace_s_per_km)}`
    connected = true
  }
  return path
})

const shown = computed(() => {
  const number = pointed.value === undefined ? selected.value : pointed.value
  return props.months.find(month => month.month === number)
})

function monthName(month: number, length: 'long' | 'short' | 'narrow'): string {
  return formatDate(monthStart(props.today, month), { month: length })
}

function describe(month: RunMonth): string {
  if (month.pace_s_per_km === null) {
    return 'no runs'
  }
  return `${formatPace(month.pace_s_per_km)}, ${formatKm(month.distance_km * 1000)} in ${plural(month.runs, 'run')}`
}
</script>

<template>
  <section class="flex min-h-0 flex-col">
    <div class="flex items-baseline justify-between gap-x-4 whitespace-nowrap">
      <h2>Runs in {{ today.slice(0, 4) }}</h2>
      <p
        v-if="shown !== undefined"
        class="text-sm text-muted tabular-nums max-[340px]:text-xs"
      >
        {{ monthName(shown.month, 'short') }}:
        <span class="text-highlighted">{{ describe(shown) }}</span>
      </p>
    </div>

    <div class="relative mt-3 flex min-h-0 flex-1 flex-col gap-5 pl-14">
      <div
        v-if="linePath !== ''"
        class="relative min-h-0 flex-3 short:hidden"
      >
        <div
          v-for="(pace, index) in paceLines"
          :key="pace"
          class="absolute inset-x-0 border-t border-default"
          :style="{ top: `${paceY(pace)}%` }"
        >
          <span class="absolute right-full -translate-y-1/2 pr-2 text-xs whitespace-nowrap text-muted tabular-nums">
            {{ index === 0 ? formatPace(pace) : formatClock(pace) }}
          </span>
        </div>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          fill="none"
          aria-hidden="true"
          class="absolute inset-0 size-full overflow-visible"
        >
          <path
            :d="linePath"
            stroke-width="2"
            stroke-linejoin="round"
            stroke-linecap="round"
            vector-effect="non-scaling-stroke"
            class="stroke-run"
          />
        </svg>
        <template
          v-for="month in months"
          :key="month.month"
        >
          <span
            v-if="month.pace_s_per_km !== null"
            class="absolute -translate-1/2 rounded-full bg-run ring-2 ring-bg transition-[width,height] duration-150"
            :class="month.month === selected ? 'size-3.5' : 'size-2.5'"
            :style="{ left: `${monthX(month.month)}%`, top: `${paceY(month.pace_s_per_km)}%` }"
          />
        </template>
      </div>

      <div class="relative grid min-h-0 flex-2 grid-cols-12 grid-rows-1 items-end border-y border-t-default border-b-accented">
        <span
          v-if="linePath !== ''"
          class="absolute top-0 right-full -translate-y-1/2 pr-2 text-xs whitespace-nowrap text-muted tabular-nums"
        >
          {{ formatKm(farthest * 1000, 0) }}
        </span>
        <span
          v-for="month in months"
          :key="month.month"
          class="mx-auto w-3/5 max-w-7 rounded-t-sm transition-colors duration-150"
          :class="{
            'bg-run': month.month === selected,
            'bg-run/60': month.month !== selected && month.month === pointed,
            'bg-run/35': month.month !== selected && month.month !== pointed
          }"
          :style="{ height: `${month.distance_km / farthest * 100}%` }"
        />
      </div>

      <div
        class="-mt-4 grid h-4 shrink-0 grid-cols-12 text-center text-xs"
        aria-hidden="true"
      >
        <span
          v-for="number in YEAR_MONTHS"
          :key="number"
          :class="{
            'font-bold text-highlighted': number === selected,
            'text-muted': number !== selected && number <= months.length,
            'text-dimmed': number > months.length
          }"
        >
          {{ monthName(number, 'narrow') }}
        </span>
      </div>

      <div
        role="group"
        aria-label="Choose a month to see it on the track"
        class="absolute inset-y-0 right-0 left-14 grid grid-cols-12"
        @pointerleave="pointed = undefined"
      >
        <button
          v-for="month in months"
          :key="month.month"
          type="button"
          class="cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-primary"
          :aria-label="`${monthName(month.month, 'long')}: ${describe(month)}`"
          :aria-pressed="month.month === selected"
          @pointerenter="pointed = month.month"
          @focus="pointed = month.month"
          @blur="pointed = undefined"
          @click="selected = month.month"
        />
      </div>
    </div>
  </section>
</template>
