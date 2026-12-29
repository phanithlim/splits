<script setup lang="ts">
const props = defineProps<{
  scene: StudioScene
  // The streets are still on their way.
  isWaiting: boolean
}>()
const choices = defineModel<StudioChoices>({ required: true })
const playing = defineModel<boolean>('playing', { required: true })

const LENGTHS = [8, 15, 30, 60, 120]
// The first frames are slower, so a guess from them is wrong.
const FIRST_GUESS_MS = 2000

const { busy, canSend, run, sendFile, saveFile } = useStudioFile()
const canMake = ref<boolean>()
const progress = ref<number>()
const left = ref('')
const video = shallowRef<File>()
let stopper: AbortController | undefined

const isSticker = computed(() => choices.value.design === 'sticker')
const megabytes = computed(() => video.value === undefined ? '' : (video.value.size / 1_000_000).toFixed(1))

// A video of an older picture would be a surprise.
watch([() => props.scene.choices, () => props.scene.card, () => props.scene.streets], () => {
  stop()
  video.value = undefined
}, { deep: true })

onMounted(async () => {
  canMake.value = await canMakeVideo(STUDIO_SIZES[choices.value.size])
  playing.value = !isSticker.value && !wantsLessMotion()
})
onBeforeUnmount(() => {
  stop()
  playing.value = false
})

function stop() {
  if (stopper !== undefined) {
    stopper.abort()
  }
}

async function send() {
  if (video.value !== undefined) {
    await sendFile(video.value)
  }
}

// A phone that goes to sleep would stop the work.
async function stayAwake(): Promise<WakeLockSentinel | undefined> {
  try {
    return await navigator.wakeLock.request('screen')
  } catch {
    return undefined
  }
}

async function make() {
  // The phone needs all its strength for the video.
  playing.value = false
  stopper = new AbortController()
  progress.value = 0
  left.value = ''
  const lock = await stayAwake()
  const started = performance.now()
  try {
    const blob = await makeVideo(props.scene, (share) => {
      progress.value = share
      const taken = performance.now() - started
      if (taken > FIRST_GUESS_MS) {
        left.value = `about ${formatDuration(Math.max(60, taken / share * (1 - share) / 1000))} left`
      }
    }, stopper.signal)
    video.value = new File([blob], `${props.scene.card.file}.mp4`, { type: VIDEO_TYPE })
  } finally {
    progress.value = undefined
    stopper = undefined
    if (lock !== undefined) {
      await lock.release()
    }
  }
}
</script>

<template>
  <p
    v-if="isSticker"
    class="text-sm text-muted"
  >
    A sticker has no background, so it can only be a picture. Choose another template for a video.
  </p>
  <p
    v-else-if="canMake === false"
    class="text-sm text-muted"
  >
    This browser cannot make a video. Try Chrome or Safari.
  </p>
  <div
    v-else
    class="space-y-5"
  >
    <div
      v-if="progress !== undefined"
      class="space-y-3"
    >
      <UProgress
        :model-value="progress * 100"
        aria-label="Exporting the video"
      />
      <div class="flex items-center justify-between gap-4 text-sm">
        <span class="tabular-nums">Exporting the video, {{ Math.round(progress * 100) }}% <span class="text-muted">{{ left }}</span></span>
        <UButton
          size="sm"
          color="neutral"
          variant="soft"
          @click="stop"
        >
          Stop
        </UButton>
      </div>
      <p class="text-sm text-muted">
        Keep this page open until it is done.
      </p>
    </div>
    <template v-else>
      <div>
        <div class="flex items-baseline justify-between gap-4">
          <h2 class="text-sm font-medium">
            Length
          </h2>
          <span class="figure">{{ choices.seconds }} seconds</span>
        </div>
        <USlider
          v-model="choices.seconds"
          :min="SHORTEST_VIDEO"
          :max="LONGEST_VIDEO"
          aria-label="Length in seconds"
          class="mt-3"
        />
        <div class="mt-3 grid grid-cols-5 gap-1">
          <UButton
            v-for="length in LENGTHS"
            :key="length"
            size="sm"
            color="neutral"
            class="justify-center tabular-nums"
            :variant="choices.seconds === length ? 'solid' : 'soft'"
            :aria-pressed="choices.seconds === length"
            @click="choices.seconds = length"
          >
            {{ length }} s
          </UButton>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <template v-if="video !== undefined">
          <UButton
            v-if="canSend"
            icon="i-lucide-send"
            :disabled="busy"
            @click="run(send, 'Could not send the video')"
          >
            Send video
          </UButton>
          <UButton
            :variant="canSend ? 'soft' : 'solid'"
            :color="canSend ? 'neutral' : 'primary'"
            icon="i-lucide-download"
            @click="saveFile(video)"
          >
            Save video
          </UButton>
          <span class="text-sm text-muted">MP4, {{ megabytes }} MB</span>
        </template>
        <UButton
          v-else
          icon="i-lucide-file-down"
          :loading="canMake === undefined || isWaiting"
          @click="run(make, 'Could not export the video')"
        >
          Export video
        </UButton>
        <UButton
          color="neutral"
          variant="ghost"
          :icon="playing ? 'i-lucide-pause' : 'i-lucide-play'"
          @click="playing = !playing"
        >
          {{ playing ? 'Pause' : 'Play' }}
        </UButton>
      </div>
      <p class="text-sm text-muted">
        Without sound, so you can add music in the app where you post it.
      </p>
    </template>
  </div>
</template>
