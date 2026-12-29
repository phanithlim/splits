<script setup lang="ts">
const props = defineProps<{
  view: ActivityDetail
}>()

const track = defineModel<Track | null>({ required: true })

const PICTURE_TYPE = 'image/png'
const TOAST_ID = 'share-picture'
// Two for each pixel on the page, so it stays sharp.
const PREVIEW_PIXELS = 680

const toast = useToast()
const open = ref(false)
const busy = ref(false)
const canShare = ref(false)
const canCopy = ref(false)

const card = computed(() => shareCard(props.view))
const choices = ref(firstChoices(card.value))
const { loading, problem, readTrack } = useTrackFile(track, () => props.view.activity.id)

const missesRoute = computed(() => {
  const metrics = props.view.detail === null ? [] : props.view.detail.metrics
  return track.value === null && canHaveRoute(props.view.activity, metrics)
})
const isMovable = computed(() => choices.value.photo !== null && choices.value.style !== 'sticker')
const label = computed(() => {
  const picture = `Picture of ${card.value.sport}, ${card.value.amount.value} ${card.value.amount.unit}`
  return isMovable.value ? `${picture}. The arrow keys move the photo.` : picture
})

// Most computers can only save or copy, a phone can send to other apps.
onMounted(() => {
  const example = new File([''], 'example.png', { type: PICTURE_TYPE })
  canShare.value = 'canShare' in navigator && navigator.canShare({ files: [example] })
  canCopy.value = 'clipboard' in navigator && 'ClipboardItem' in window
})

function movePhoto(photoX: number, photoY: number) {
  choices.value.photoX = photoX
  choices.value.photoY = photoY
}

function makePicture(): Promise<Blob> {
  const canvas = document.createElement('canvas')
  drawShare(canvas, card.value, choices.value, sizeOf(choices.value).width)
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob === null) {
        reject(new Error('Your browser could not make the picture.'))
      } else {
        resolve(blob)
      }
    }, PICTURE_TYPE)
  })
}

async function run(action: () => Promise<void>, failed: string) {
  busy.value = true
  try {
    await action()
  } catch (error) {
    // I closed the list of apps myself.
    const isMyChoice = error instanceof DOMException && error.name === 'AbortError'
    if (!isMyChoice) {
      toast.add({ id: TOAST_ID, title: failed, description: 'Your browser did not allow it. Another browser may.', color: 'error' })
    }
  } finally {
    busy.value = false
  }
}

async function share() {
  const file = new File([await makePicture()], shareFileName(card.value), { type: PICTURE_TYPE })
  await navigator.share({ files: [file] })
}

async function save() {
  const address = URL.createObjectURL(await makePicture())
  const link = document.createElement('a')
  link.href = address
  link.download = shareFileName(card.value)
  link.click()
  URL.revokeObjectURL(address)
  toast.add({ id: TOAST_ID, title: 'Picture saved', color: 'success' })
}

async function copy() {
  // Safari only allows this when the picture is still a promise.
  await navigator.clipboard.write([new ClipboardItem({ [PICTURE_TYPE]: makePicture() })])
  toast.add({ id: TOAST_ID, title: 'Picture copied', color: 'success' })
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Share this activity"
    description="The picture is made in your browser. Nothing is uploaded."
    :ui="{ content: 'sm:max-w-3xl', footer: 'justify-end' }"
  >
    <UButton
      size="sm"
      color="neutral"
      variant="outline"
      icon="i-lucide-share"
    >
      Share
    </UButton>

    <template #body>
      <div class="grid gap-6 sm:grid-cols-[17rem_minmax(0,1fr)] sm:gap-8">
        <div class="grid place-items-center self-start sm:h-121">
          <ShareCanvas
            :card="card"
            :choices="choices"
            :pixels="PREVIEW_PIXELS"
            :movable="isMovable"
            :aria-label="label"
            class="max-h-88 max-w-full rounded-lg shadow-lg ring ring-default sm:max-h-121"
            :class="{ 'see-through shadow-none': choices.style === 'sticker' }"
            @move="movePhoto"
          />
        </div>
        <ShareOptions
          v-model="choices"
          :card="card"
          :misses-route="missesRoute"
          :reading-route="loading"
          :route-problem="problem"
          @read-route="readTrack"
        />
      </div>
    </template>

    <template #footer>
      <UButton
        v-if="canCopy"
        color="neutral"
        variant="ghost"
        icon="i-lucide-copy"
        :disabled="busy"
        @click="run(copy, 'Could not copy the picture')"
      >
        Copy
      </UButton>
      <UButton
        :color="canShare ? 'neutral' : 'primary'"
        :variant="canShare ? 'outline' : 'solid'"
        icon="i-lucide-download"
        :disabled="busy"
        @click="run(save, 'Could not save the picture')"
      >
        Save picture
      </UButton>
      <UButton
        v-if="canShare"
        icon="i-lucide-share"
        :disabled="busy"
        @click="run(share, 'Could not share the picture')"
      >
        Share
      </UButton>
    </template>
  </UModal>
</template>
