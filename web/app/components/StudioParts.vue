<script setup lang="ts">
const props = defineProps<{ card: StudioCard }>()
const choices = defineModel<StudioChoices>({ required: true })

const PARTS: { name: string, value: WidgetName }[] = [
  { name: 'Big number', value: 'amount' },
  { name: 'Effort line', value: 'effort' },
  { name: 'Date', value: 'date' },
  { name: 'Splits name', value: 'mark' }
]
const DRAWINGS: Record<StudioArt, string> = {
  route: 'Route',
  athlete: 'Athlete',
  columns: 'Columns',
  days: 'Every day',
  medals: 'Medals',
  sports: 'Sports',
  number: 'The year',
  rows: 'List',
  ring: 'Ring',
  tree: 'Tree',
  digits: 'Next year',
  lanes: 'Lanes',
  ribbon: 'Wall',
  heat: 'All routes',
  bloom: 'Flower',
  metro: 'Lines',
  curve: 'Line',
  dots: 'Dots',
  ridges: 'Ridges',
  city: 'Houses',
  bars: 'Bars',
  squares: 'Every day',
  commits: 'History',
  plan: 'Plan',
  level: 'Level',
  snake: 'Snake',
  treasure: 'Islands',
  none: 'Nothing'
}

const figures = computed(() => smallFigures(props.card, choices.value.amount))
// The effort line is not in every template.
const parts = computed(() => PARTS.filter(part => part.value !== 'effort' || designOf(choices.value.design).hasEffort))
const drawings = computed(() => drawingsOf(props.card, choices.value.design))
const drawing = computed(() => lookOf(props.card, choices.value).drawing)
// What can change in the video: the big number, and the small ones that the watch knows on the way.
const liveNames = computed(() => {
  if (designOf(choices.value.design).isPrinted === true) {
    return []
  }
  const small = figures.value.filter(figure => figure.live !== undefined && choices.value.figures.includes(figure.name))
  return [chosenAmount(props.card, choices.value).name, ...small.map(figure => figure.name)]
})
const hasMoves = computed(() => Object.keys(choices.value.moves).some(key => key.startsWith(`${choices.value.design}-`)))

// The old big number takes the place of the new one.
function chooseAmount(name: string) {
  choices.value.figures = choices.value.figures.map(chosen => chosen === name ? choices.value.amount : chosen)
  choices.value.amount = name
  choices.value.hidden = choices.value.hidden.filter(hidden => hidden !== 'amount')
}

function toggleFigure(name: string) {
  if (choices.value.figures.includes(name)) {
    choices.value.figures = choices.value.figures.filter(chosen => chosen !== name)
  } else {
    // A fourth one takes the place of the oldest.
    choices.value.figures = [...choices.value.figures, name].slice(-MOST_FIGURES)
  }
}

function toggleLive(name: string) {
  if (choices.value.still.includes(name)) {
    choices.value.still = choices.value.still.filter(still => still !== name)
  } else {
    choices.value.still = [...choices.value.still, name]
  }
}

function togglePart(name: WidgetName) {
  if (choices.value.hidden.includes(name)) {
    choices.value.hidden = choices.value.hidden.filter(hidden => hidden !== name)
  } else {
    choices.value.hidden = [...choices.value.hidden, name]
  }
}

function putBack() {
  const kept = Object.entries(choices.value.moves).filter(([key]) => !key.startsWith(`${choices.value.design}-`))
  choices.value.moves = Object.fromEntries(kept)
}
</script>

<template>
  <div class="space-y-4">
    <div v-if="card.amounts.length > 1">
      <h2 class="mb-2 text-sm font-medium">
        Big number
      </h2>
      <div
        role="group"
        aria-label="Big number"
        class="flex flex-wrap gap-2"
      >
        <UButton
          v-for="amount in card.amounts"
          :key="amount.name"
          size="sm"
          color="neutral"
          :variant="choices.amount === amount.name ? 'solid' : 'outline'"
          :aria-pressed="choices.amount === amount.name"
          @click="chooseAmount(amount.name)"
        >
          {{ amount.name }}
        </UButton>
      </div>
    </div>
    <div v-if="figures.length > 0">
      <h2 class="mb-2 text-sm font-medium">
        Figures, up to {{ MOST_FIGURES }}
      </h2>
      <div class="flex flex-wrap gap-2">
        <UButton
          v-for="figure in figures"
          :key="figure.name"
          size="sm"
          color="neutral"
          :variant="choices.figures.includes(figure.name) ? 'solid' : 'outline'"
          :aria-pressed="choices.figures.includes(figure.name)"
          @click="toggleFigure(figure.name)"
        >
          {{ figure.name }}
        </UButton>
      </div>
    </div>
    <div v-if="liveNames.length > 0">
      <h2 class="mb-2 text-sm font-medium">
        Live in the video
      </h2>
      <div class="flex flex-wrap gap-2">
        <UButton
          v-for="name in liveNames"
          :key="name"
          size="sm"
          color="neutral"
          icon="i-lucide-activity"
          :variant="choices.still.includes(name) ? 'outline' : 'solid'"
          :aria-pressed="!choices.still.includes(name)"
          @click="toggleLive(name)"
        >
          {{ name }}
        </UButton>
      </div>
      <p class="mt-2 text-sm text-muted">
        These change on the way, like on a watch. The end shows the whole {{ card.year === null ? 'training' : 'year' }}.
      </p>
    </div>
    <div>
      <h2 class="mb-2 text-sm font-medium">
        Also show
      </h2>
      <div class="flex flex-wrap gap-2">
        <UButton
          v-for="part in parts"
          :key="part.value"
          size="sm"
          color="neutral"
          :variant="choices.hidden.includes(part.value) ? 'outline' : 'solid'"
          :aria-pressed="!choices.hidden.includes(part.value)"
          @click="togglePart(part.value)"
        >
          {{ part.name }}
        </UButton>
      </div>
    </div>
    <div v-if="drawings.length > 1">
      <h2 class="mb-2 text-sm font-medium">
        Drawing
      </h2>
      <div
        role="group"
        aria-label="Drawing"
        class="flex flex-wrap gap-2"
      >
        <UButton
          v-for="art in drawings"
          :key="art"
          size="sm"
          color="neutral"
          :variant="drawing === art ? 'solid' : 'outline'"
          :aria-pressed="drawing === art"
          @click="choices = withLook(choices, { drawing: art })"
        >
          {{ DRAWINGS[art] }}
        </UButton>
      </div>
    </div>
    <p class="text-sm text-muted">
      Drag anything on the picture to move it. Pull its corner to change the size.
    </p>
    <UButton
      v-if="hasMoves"
      size="sm"
      color="neutral"
      variant="soft"
      icon="i-lucide-rotate-ccw"
      @click="putBack"
    >
      Put everything back
    </UButton>
  </div>
</template>
