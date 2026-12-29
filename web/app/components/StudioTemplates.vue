<script setup lang="ts">
const props = defineProps<{
  scene: StudioScene
  // About the streets.
  problem: string
}>()

const choices = defineModel<StudioChoices>({ required: true })

const SIZES: StudioSize[] = ['story', 'tiktok', 'post', 'square']
// The makers of the map ask for this wherever it is shown.
const MAP_CREDIT = 'Map: OpenFreeMap © OpenMapTiles, data from OpenStreetMap (openstreetmap.org/copyright)'

// Only for a list that is long. The names are what I look for.
const STYLES: { name: string, value: StudioStyle }[] = [
  { name: 'Routes', value: 'route' },
  { name: 'Graphs', value: 'graph' },
  { name: 'Minimal', value: 'minimal' },
  { name: 'Developer', value: 'developer' },
  { name: 'Games', value: 'game' },
  { name: 'Things', value: 'thing' },
  { name: 'Festive', value: 'festive' }
]

const photoInput = useTemplateRef<HTMLInputElement>('photoInput')
const photoProblem = ref('')

const toast = useToast()
const style = useState<StudioStyle | 'all'>('studio style', () => 'all')
const fitting = computed(() => designsFor(props.scene.card))
const styles = computed(() => STYLES.filter(entry => fitting.value.some(design => designOf(design).style === entry.value)))
const chosenStyle = computed(() => styles.value.some(entry => entry.value === style.value) ? style.value : 'all')
const templates = computed(() => fitting.value.filter(design => chosenStyle.value === 'all' || designOf(design).style === chosenStyle.value).map(design => ({
  design,
  name: designOf(design).name,
  // The streets lie at another place in the other templates.
  scene: { card: props.scene.card, choices: { ...choices.value, design }, streets: design === choices.value.design ? props.scene.streets : null }
})))
const hasOwnSize = computed(() => designOf(choices.value.design).size !== null)

async function copyCredit() {
  await navigator.clipboard.writeText(MAP_CREDIT)
  toast.add({ id: 'map-credit', title: 'Copied. Paste it under your post.', color: 'success', duration: 2500 })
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
  <div class="space-y-3 lg:space-y-4">
    <div
      role="group"
      aria-label="Style"
      class="-mx-4 flex scrollbar-none gap-1.5 overflow-x-auto px-4 side:mx-0 side:flex-wrap side:px-0"
    >
      <UButton
        v-for="entry in [{ name: 'All', value: 'all' as const }, ...styles]"
        :key="entry.value"
        size="sm"
        color="neutral"
        class="shrink-0 rounded-full px-3"
        :variant="chosenStyle === entry.value ? 'solid' : 'soft'"
        :aria-pressed="chosenStyle === entry.value"
        @click="style = entry.value"
      >
        {{ entry.name }}
      </UButton>
    </div>
    <div
      role="group"
      aria-label="Template"
      class="-mx-4 flex gap-3 overflow-x-auto px-4 py-1 side:mx-0 side:grid side:grid-cols-3 side:overflow-visible side:px-0 lg:gap-4"
    >
      <button
        v-for="template in templates"
        :key="template.design"
        type="button"
        class="flex shrink-0 cursor-pointer flex-col gap-1.5 rounded-lg text-center text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        :class="choices.design === template.design ? 'font-semibold text-highlighted' : 'text-muted hover:text-default'"
        :aria-pressed="choices.design === template.design"
        @click="choices.design = template.design"
      >
        <span class="flex flex-1 items-center justify-center">
          <StudioCanvas
            :scene="template.scene"
            :pixels="240"
            class="h-28 rounded-md side:h-auto side:w-full"
            :class="{ 'ring-3 ring-primary ring-offset-2 ring-offset-(--ui-bg)': choices.design === template.design, 'see-through': template.design === 'sticker' }"
          />
        </span>
        {{ template.name }}
      </button>
    </div>

    <div class="flex flex-wrap items-center gap-2 sm:gap-x-4">
      <div
        v-if="!hasOwnSize"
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
            :style="{ aspectRatio: `${STUDIO_SIZES[size].width} / ${STUDIO_SIZES[size].height}` }"
          />
          {{ STUDIO_SIZES[size].name }}
        </UButton>
      </div>
      <template v-if="designOf(choices.design).takesPhoto">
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
          variant="soft"
          icon="i-lucide-image-plus"
          aria-label="Add a photo"
          @click="choosePhoto"
        >
          <!-- Five buttons have no room on a phone. -->
          <span class="max-sm:hidden">Add a photo</span>
        </UButton>
        <UButton
          v-else
          size="sm"
          color="neutral"
          variant="soft"
          icon="i-lucide-image-off"
          aria-label="Remove photo"
          @click="choices.photo = null"
        >
          <span class="max-sm:hidden">Remove photo</span>
        </UButton>
      </template>
    </div>
    <p
      v-if="!hasOwnSize"
      class="text-sm text-muted"
    >
      For {{ STUDIO_SIZES[choices.size].use }}.
    </p>
    <div
      v-if="hasStreets(choices.design)"
      class="flex items-start gap-2 text-sm text-muted"
    >
      <p>Map from OpenFreeMap, © OpenMapTiles, © OpenStreetMap. It is not on the picture, so please put it under your post.</p>
      <UButton
        size="sm"
        color="neutral"
        variant="soft"
        icon="i-lucide-copy"
        @click="copyCredit"
      >
        Copy
      </UButton>
    </div>
    <p
      v-if="photoProblem !== '' || problem !== ''"
      role="alert"
      class="text-sm text-error"
    >
      {{ photoProblem === '' ? problem : photoProblem }}
    </p>
  </div>
</template>
