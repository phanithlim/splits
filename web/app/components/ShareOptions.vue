<script setup lang="ts">
defineProps<{
  card: ShareCard
  // The route is still at COROS.
  missesRoute: boolean
  readingRoute: boolean
  routeProblem: string
}>()

const choices = defineModel<ShareChoices>({ required: true })
defineEmits<{ readRoute: [] }>()

const STYLES: { name: string, value: ShareStyle }[] = [
  { name: 'Split', value: 'split' },
  { name: 'Poster', value: 'poster' },
  { name: 'Sticker', value: 'sticker' }
]
const SIZES: ShareSize[] = ['story', 'post', 'square']
const LONGEST_TEXT = 60

const photoInput = useTemplateRef<HTMLInputElement>('photoInput')
const photoProblem = ref('')

function toggleFigure(name: string) {
  if (choices.value.figures.includes(name)) {
    choices.value.figures = choices.value.figures.filter(chosen => chosen !== name)
  } else {
    // A fourth one takes the place of the oldest.
    choices.value.figures = [...choices.value.figures, name].slice(-MOST_FIGURES)
  }
}

function choosePhoto() {
  if (photoInput.value !== null) {
    photoInput.value.click()
  }
}

async function addPhoto(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files === null ? undefined : input.files[0]
  if (file === undefined) {
    return
  }
  photoProblem.value = ''
  try {
    choices.value.photo = await readPhoto(file)
    choices.value.photoX = 0.5
    choices.value.photoY = 0.5
  } catch {
    photoProblem.value = 'This file is not a picture your browser can read. Try a JPG or PNG.'
  }
  // The same file can be chosen again.
  input.value = ''
}
</script>

<template>
  <div class="space-y-5">
    <div
      role="group"
      aria-label="Style"
      class="grid grid-cols-3 gap-3"
    >
      <button
        v-for="style in STYLES"
        :key="style.value"
        type="button"
        class="cursor-pointer rounded-lg text-center text-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
        :class="choices.style === style.value ? 'font-semibold text-highlighted' : 'text-muted hover:text-default'"
        :aria-pressed="choices.style === style.value"
        @click="choices.style = style.value"
      >
        <span
          class="mb-1.5 grid h-28 place-items-center overflow-hidden rounded-lg bg-elevated p-2 ring-1"
          :class="choices.style === style.value ? 'ring-2 ring-primary' : 'ring-accented'"
        >
          <ShareCanvas
            :card="card"
            :choices="{ ...choices, style: style.value, size: 'post' }"
            :pixels="180"
            aria-hidden="true"
            class="max-h-24 max-w-full rounded-sm"
            :class="{ 'see-through': style.value === 'sticker' }"
          />
        </span>
        {{ style.name }}
      </button>
    </div>

    <div
      v-if="choices.style !== 'sticker'"
      class="flex flex-wrap items-center justify-between gap-3"
    >
      <div
        role="group"
        aria-label="Size"
        class="flex gap-1"
      >
        <UButton
          v-for="size in SIZES"
          :key="size"
          size="sm"
          color="neutral"
          :variant="choices.size === size ? 'soft' : 'ghost'"
          :aria-pressed="choices.size === size"
          @click="choices.size = size"
        >
          <!-- The shape of the picture. -->
          <span
            class="h-4 rounded-xs border-2 border-current"
            :style="{ aspectRatio: `${SHARE_SIZES[size].width} / ${SHARE_SIZES[size].height}` }"
          />
          {{ SHARE_SIZES[size].name }}
        </UButton>
      </div>
      <input
        ref="photoInput"
        type="file"
        accept="image/*"
        class="hidden"
        @change="addPhoto"
      >
      <UButton
        v-if="choices.photo === null"
        size="sm"
        color="neutral"
        variant="outline"
        icon="i-lucide-image-plus"
        @click="choosePhoto"
      >
        Add a photo
      </UButton>
      <UButton
        v-else
        size="sm"
        color="neutral"
        variant="outline"
        icon="i-lucide-x"
        @click="choices.photo = null"
      >
        Remove photo
      </UButton>
      <p
        v-if="photoProblem !== ''"
        role="alert"
        class="w-full text-sm text-error"
      >
        {{ photoProblem }}
      </p>
    </div>

    <div class="grid gap-3 sm:grid-cols-2">
      <UFormField label="Title">
        <UInput
          v-model="choices.title"
          :maxlength="LONGEST_TEXT"
          class="w-full"
        />
      </UFormField>
      <UFormField label="Place">
        <UInput
          v-model="choices.place"
          :maxlength="LONGEST_TEXT"
          icon="i-lucide-map-pin"
          placeholder="Any name you like"
          class="w-full"
        />
      </UFormField>
    </div>

    <div v-if="card.figures.length > 0">
      <p class="mb-2 text-sm font-medium">
        Figures, up to {{ MOST_FIGURES }}
      </p>
      <div class="flex flex-wrap gap-2">
        <UButton
          v-for="figure in card.figures"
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

    <UCheckbox
      v-if="card.route.length > 0"
      v-model="choices.showsRoute"
      label="Show my route"
    />
    <div v-else-if="missesRoute">
      <UButton
        size="sm"
        color="neutral"
        variant="outline"
        icon="i-lucide-route"
        :loading="readingRoute"
        @click="$emit('readRoute')"
      >
        Add my route
      </UButton>
      <p
        v-if="routeProblem !== ''"
        role="alert"
        class="mt-2 text-sm text-error"
      >
        {{ routeProblem }}
      </p>
    </div>
  </div>
</template>
