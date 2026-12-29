<script setup lang="ts">
const { card, missing = 0, reading = '', routeProblem = '' } = defineProps<{
  card: StudioCard
  // So many routes are still at COROS.
  missing?: number
  // Like Reading 2 of 5.
  reading?: string
  routeProblem?: string
}>()

defineEmits<{ readRoutes: [] }>()

type Tool = 'template' | 'colour' | 'parts' | 'text' | 'video'
const TOOLS: { name: string, value: Tool, icon: string }[] = [
  { name: 'Template', value: 'template', icon: 'i-lucide-layout-template' },
  { name: 'Colour', value: 'colour', icon: 'i-lucide-palette' },
  { name: 'Parts', value: 'parts', icon: 'i-lucide-gauge' },
  { name: 'Text', value: 'text', icon: 'i-lucide-type' },
  { name: 'Video', value: 'video', icon: 'i-lucide-clapperboard' }
]
const LONGEST_TEXT = 60

const router = useRouter()
const choices = useStudioChoices(card)
const tool = ref<Tool>('template')
const playing = ref(false)

const { streets, loading: readingStreets, problem: streetsProblem } = useStreets(() => card, () => choices.value)
const { busy, canSend, canCopy, run, sendFile, saveFile, copyPicture } = useStudioFile()
const scene = computed<StudioScene>(() => ({ card, choices: choices.value, streets: streets.value }))

// An event greets by itself until I write something.
const note = computed({
  get: () => noteOf(card, choices.value),
  set: (text) => {
    choices.value.note = text
  }
})

async function goBack() {
  if (window.history.state.back === null) {
    await navigateTo('/studio')
  } else {
    router.back()
  }
}

async function pictureFile(): Promise<File> {
  return new File([await makePicture(scene.value)], `${card.file}.png`, { type: PICTURE_TYPE })
}

async function send() {
  await sendFile(await pictureFile())
}

async function save() {
  saveFile(await pictureFile())
}

async function copy() {
  await copyPicture(makePicture(scene.value))
}
</script>

<template>
  <div class="flex h-full flex-col">
    <header class="flex shrink-0 items-center gap-2 border-b border-default px-3 py-2 lg:px-5">
      <UButton
        color="neutral"
        variant="ghost"
        icon="i-lucide-arrow-left"
        aria-label="Back"
        @click="goBack"
      />
      <h1 class="mr-auto truncate text-lg">
        {{ card.title }}
      </h1>
      <!-- The video has its own buttons. -->
      <template v-if="tool !== 'video'">
        <UButton
          v-if="canCopy"
          color="neutral"
          variant="ghost"
          icon="i-lucide-copy"
          aria-label="Copy picture"
          title="Copy picture"
          :disabled="busy || readingStreets"
          @click="run(copy, 'Could not copy the picture')"
        />
        <UButton
          v-if="canSend"
          color="neutral"
          variant="ghost"
          icon="i-lucide-download"
          aria-label="Save picture"
          title="Save picture"
          :disabled="busy || readingStreets"
          @click="run(save, 'Could not save the picture')"
        />
        <UButton
          v-if="canSend"
          icon="i-lucide-send"
          :disabled="busy || readingStreets"
          @click="run(send, 'Could not send the picture')"
        >
          Send
        </UButton>
        <UButton
          v-else
          icon="i-lucide-download"
          :disabled="busy || readingStreets"
          @click="run(save, 'Could not save the picture')"
        >
          Save picture
        </UButton>
      </template>
    </header>

    <div class="flex min-h-0 flex-1 flex-col side:flex-row">
      <div class="relative flex min-h-0 flex-1 flex-col bg-elevated p-4 lg:p-8">
        <StudioStage
          v-model="choices"
          :scene="scene"
          :playing="playing"
          class="flex-1"
        />
        <p
          v-if="readingStreets"
          role="status"
          class="absolute inset-x-0 bottom-6 mx-auto w-fit rounded-md bg-default px-3 py-1.5 text-sm"
        >
          Drawing the streets
        </p>
      </div>

      <!-- On a phone the tools are at the bottom, near the thumb. -->
      <div class="flex shrink-0 flex-col border-t border-default side:w-[min(30rem,42vw)] side:flex-col-reverse side:justify-end side:border-t-0 side:border-l">
        <div class="h-60 overflow-y-auto p-4 side:h-auto side:min-h-0 side:flex-1 lg:p-6">
          <template v-if="tool === 'template'">
            <MissingRoutes
              v-if="missing > 0"
              :missing="missing"
              :reading="reading"
              :problem="routeProblem"
              class="mb-4"
              @read="$emit('readRoutes')"
            />
            <StudioTemplates
              v-model="choices"
              :scene="scene"
              :problem="streetsProblem"
            />
          </template>
          <StudioColour
            v-else-if="tool === 'colour'"
            v-model="choices"
            :card="card"
          />
          <StudioParts
            v-else-if="tool === 'parts'"
            v-model="choices"
            :card="card"
          />
          <div
            v-else-if="tool === 'text'"
            class="grid gap-3"
          >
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
            <UFormField label="Own words">
              <UInput
                v-model="note"
                :maxlength="LONGEST_TEXT"
                placeholder="First 10 km of the year"
                class="w-full"
              />
            </UFormField>
          </div>
          <StudioVideo
            v-else
            v-model="choices"
            v-model:playing="playing"
            :scene="scene"
            :is-waiting="readingStreets"
          />
        </div>
        <div
          role="group"
          aria-label="Tools"
          class="flex shrink-0 border-t border-default pb-[env(safe-area-inset-bottom)] side:border-t-0 side:border-b side:pb-0"
        >
          <button
            v-for="entry in TOOLS"
            :key="entry.value"
            type="button"
            class="flex flex-1 cursor-pointer flex-col items-center gap-1 py-2.5 text-xs focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
            :class="tool === entry.value ? 'font-semibold text-primary' : 'text-muted hover:text-default'"
            :aria-pressed="tool === entry.value"
            @click="tool = entry.value"
          >
            <UIcon
              :name="entry.icon"
              class="size-5"
            />
            {{ entry.name }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
