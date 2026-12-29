<script setup lang="ts">
const props = defineProps<{
  points: TrackPoint[]
  lines: TrackLine[]
  places: number[]
  range?: TrackRange
  playing: boolean
  // The chosen line colours the route, so without a map there is nothing to choose.
  choosable: boolean
}>()

const emit = defineEmits<{ play: [] }>()
const figure = defineModel<TrackFigure>({ required: true })
const pointed = defineModel<number>('pointed')

const TICK_STEPS = [0.5, 1, 2, 5, 10, 20, 50, 100]
const MOST_TICKS = 12
const TICK_WIDTH = 44
// Room for the thickness of the line.
const EDGE = 3

const { width, height } = useBox('box')
const isDistance = computed(() => props.points.some(point => point.distance_m !== null && point.distance_m > 0))
const unit = computed(() => isDistance.value ? 'km' : 'min')
const end = computed(() => Math.max(1, Number(props.places[props.places.length - 1])))
const stripHeight = computed(() => height.value / Math.max(1, props.lines.length))

function x(index: number): number {
  return Number(props.places[index]) / end.value * width.value
}

function y(line: TrackLine, index: number): number | null {
  const share = trackShare(line, index)
  if (share === null) {
    return null
  }
  const room = stripHeight.value - 10
  return room - EDGE - share * (room - 2 * EDGE)
}

// The line stops where the watch measured nothing. Each piece has its own ground.
function drawLine(line: TrackLine): { path: string, area: string } {
  const pieces: string[][] = [[]]
  props.points.forEach((_, index) => {
    const top = y(line, index)
    const piece = pieces[pieces.length - 1]
    if (top !== null && piece !== undefined) {
      piece.push(`${x(index).toFixed(1)} ${top.toFixed(1)}`)
    } else if (piece === undefined || piece.length > 0) {
      pieces.push([])
    }
  })
  const drawn = pieces.filter(piece => piece.length > 1)
  const ground = stripHeight.value - 10
  return {
    path: drawn.map(piece => `M${piece.join('L')}`).join(''),
    area: drawn.map((piece) => {
      const from = String(piece[0]).split(' ')[0]
      const to = String(piece[piece.length - 1]).split(' ')[0]
      return `M${from} ${ground}L${piece.join('L')}L${to} ${ground}Z`
    }).join('')
  }
}

const rows = computed(() => props.lines.map((line, row) => ({ line, top: row * stripHeight.value + 5, ...drawLine(line) })))

const ticks = computed(() => {
  const total = isDistance.value ? end.value / 1000 : end.value / 60
  const most = Math.min(MOST_TICKS, Math.floor(width.value / TICK_WIDTH))
  const step = TICK_STEPS.find(candidate => total / candidate <= most)
  const list: { value: number, left: number }[] = []
  if (step === undefined) {
    return list
  }
  for (let value = 0; value <= total; value += step) {
    list.push({ value, left: value / total * width.value })
  }
  return list
})

function isStrong(line: TrackLine): boolean {
  return !props.choosable || line.figure === figure.value
}

const chosenRow = computed(() => Math.max(0, props.lines.findIndex(line => line.figure === figure.value)))

function valueText(line: TrackLine): string {
  const value = pointed.value === undefined ? undefined : line.values[pointed.value]
  return formatTrackValue(line.figure, value === undefined ? null : value)
}

// The unit stands beside the name, so the axis has numbers only.
function axisText(line: TrackLine, value: number): string {
  return String(formatTrackValue(line.figure, value).split('\u00A0')[0])
}

const placeText = computed(() => {
  if (pointed.value === undefined) {
    return ''
  }
  const place = Number(props.places[pointed.value])
  return isDistance.value ? formatKm(place, 2) : formatClock(place)
})
const pointedText = computed(() => {
  if (pointed.value === undefined) {
    return 'Whole activity'
  }
  return [placeText.value, ...props.lines.map(line => `${line.name} ${valueText(line)}`)].join(', ')
})

function point(event: PointerEvent) {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  pointed.value = nearestPlace(props.places, (event.clientX - box.left) / box.width * end.value)
}

function step(places: number) {
  const now = pointed.value === undefined ? 0 : pointed.value
  pointed.value = Math.min(props.points.length - 1, Math.max(0, now + places))
}
</script>

<template>
  <div class="flex flex-col">
    <div class="relative grid min-h-0 flex-1 grid-cols-[7.5rem_minmax(0,1fr)] sm:grid-cols-[9.5rem_minmax(0,1fr)]">
      <!-- The name and its line are one row, and this lies behind the chosen one. -->
      <div
        v-if="choosable"
        class="chosen absolute inset-x-0 top-0 rounded-lg bg-elevated"
        :style="{ height: `${100 / lines.length}%`, transform: `translateY(${chosenRow * 100}%)` }"
      />
      <div
        class="relative flex flex-col"
        :role="choosable ? 'group' : undefined"
        :aria-label="choosable ? 'Colour the route by' : undefined"
      >
        <component
          :is="choosable ? 'button' : 'div'"
          v-for="line in lines"
          :key="line.figure"
          :type="choosable ? 'button' : undefined"
          class="flex min-h-0 flex-1 justify-between gap-2 rounded-lg py-1.5 pr-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
          :class="[choosable ? 'cursor-pointer pl-3' : '', isStrong(line) ? 'text-highlighted' : 'text-muted hover:text-default']"
          :aria-pressed="choosable ? line.figure === figure : undefined"
          @click="figure = line.figure"
        >
          <span class="self-center text-sm">
            <span
              class="block"
              :class="{ 'font-semibold': isStrong(line) }"
            >{{ line.name }}</span>
            <span
              v-if="pointed === undefined"
              class="text-xs text-muted"
            >{{ line.unit }}</span>
            <span
              v-else
              class="font-semibold whitespace-nowrap text-highlighted tabular-nums"
            >{{ valueText(line) }}</span>
          </span>
          <span class="flex flex-col justify-between text-right text-xs leading-none text-muted tabular-nums">
            <span>{{ axisText(line, line.high) }}</span>
            <span>{{ axisText(line, line.low) }}</span>
          </span>
        </component>
      </div>
      <div
        ref="box"
        class="relative touch-pan-y rounded-sm focus-visible:outline-2 focus-visible:outline-primary"
        tabindex="0"
        role="slider"
        aria-label="Place in the activity"
        :aria-valuemin="0"
        :aria-valuemax="points.length - 1"
        :aria-valuenow="pointed === undefined ? 0 : pointed"
        :aria-valuetext="pointedText"
        @pointermove="point"
        @pointerdown="point"
        @pointerleave="pointed = undefined"
        @blur="pointed = undefined"
        @keydown.right.prevent="step(Math.ceil(points.length / 100))"
        @keydown.left.prevent="step(-Math.ceil(points.length / 100))"
      >
        <svg
          v-if="width > 0"
          :width="width"
          :height="height"
          fill="none"
          class="drawn absolute inset-0"
          aria-hidden="true"
        >
          <rect
            v-if="range !== undefined"
            :x="x(range.from)"
            :width="Math.max(1, x(range.to) - x(range.from))"
            y="0"
            :height="height"
            class="fill-run/15"
            :class="{ part: !playing }"
          />
          <g
            v-for="row in rows"
            :key="row.line.figure"
            :transform="`translate(0 ${row.top})`"
          >
            <path
              :d="row.area"
              class="transition-[fill] duration-300"
              :class="isStrong(row.line) ? 'fill-run/15' : 'fill-(--hill)/50'"
            />
            <path
              :d="row.path"
              stroke-width="2"
              stroke-linejoin="round"
              class="transition-[stroke] duration-300"
              :class="isStrong(row.line) ? 'stroke-run' : 'stroke-(--ui-text-dimmed)'"
            />
          </g>
          <template v-if="pointed !== undefined">
            <line
              :x1="x(pointed)"
              :x2="x(pointed)"
              y1="0"
              :y2="height"
              class="stroke-(--ui-text-highlighted)"
            />
            <template
              v-for="(line, row) in lines"
              :key="line.figure"
            >
              <circle
                v-if="y(line, pointed) !== null"
                :cx="x(pointed)"
                :cy="row * stripHeight + 5 + Number(y(line, pointed))"
                r="4.5"
                stroke-width="2"
                class="fill-(--ui-text-highlighted) stroke-(--ui-bg)"
              />
            </template>
          </template>
        </svg>
      </div>
    </div>
    <div class="mt-1.5 grid grid-cols-[7.5rem_minmax(0,1fr)] sm:grid-cols-[9.5rem_minmax(0,1fr)]">
      <UButton
        size="xs"
        color="neutral"
        variant="ghost"
        :icon="playing ? 'i-lucide-pause' : 'i-lucide-play'"
        class="justify-self-start"
        :class="choosable ? 'pl-3' : 'pl-0'"
        @click="emit('play')"
      >
        {{ playing ? 'Pause' : 'Replay' }}
      </UButton>
      <div class="relative h-6 text-xs text-muted tabular-nums">
        <span
          v-for="tick in ticks"
          :key="tick.value"
          class="absolute first:translate-x-0 not-first:-translate-x-1/2"
          :style="{ left: `${tick.left}px` }"
        >{{ tick.value === 0 ? unit : tick.value }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .chosen {
    transition: transform 320ms cubic-bezier(0.3, 1.2, 0.4, 1);
  }

  .part {
    transition: x 320ms cubic-bezier(0.3, 1, 0.4, 1), width 320ms cubic-bezier(0.3, 1, 0.4, 1);
  }

  /* The lines run from the start to the finish, once. */
  .drawn {
    animation: draw 1100ms cubic-bezier(0.4, 0, 0.2, 1) backwards;
  }
}

@keyframes draw {
  from { clip-path: inset(0 100% 0 0); }
  to { clip-path: inset(0); }
}
</style>
