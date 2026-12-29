<script setup lang="ts">
const props = defineProps<{
  activity: Activity
  metrics: Metric[]
  laps: Lap[]
  lap?: number
}>()

const track = defineModel<Track | null>({ required: true })

const loading = ref(false)
const problem = ref('')
const figure = ref<TrackFigure>('pace')

const points = computed(() => track.value === null ? [] : track.value.points)
const { pointed, playing, toggleReplay, point } = useReplay(() => points.value.length)
const lines = computed(() => readTrackLines(points.value))
const line = computed(() => {
  const chosen = lines.value.find(candidate => candidate.figure === figure.value)
  return chosen === undefined ? lines.value[0] : chosen
})
const places = computed(() => trackPlaces(points.value))
const lapPart = computed(() => props.lap === undefined ? undefined : lapRange(props.laps, props.lap, places.value))
const colouredPart = computed(() => {
  if (playing.value && pointed.value !== undefined) {
    return { from: 0, to: pointed.value }
  }
  return lapPart.value
})

// Some sports have their own drawing, which needs no file. All others get a map, if there is one.
const scene = computed(() => sceneOf(props.activity, props.metrics))
const hasMap = computed(() => scene.value === '' && points.value.some(candidate => candidate.lat !== null))

const hasRoute = computed(() => scene.value === '' && props.activity.distance_m !== null)
const action = computed(() => {
  if (hasRoute.value) {
    return 'Show the map'
  }
  return scene.value === 'treadmill' ? 'Show pace and heart rate' : 'Show the heart rate'
})

// Written out in full, so Tailwind finds the class names.
const stripsSize = computed(() => {
  if (hasMap.value) {
    return 'h-56 shrink-0'
  }
  if (scene.value === 'rope') {
    return 'h-44 shrink-0'
  }
  if (scene.value === 'treadmill') {
    return 'h-80 shrink-0 lg:h-auto lg:min-h-0 lg:flex-1 lg:shrink'
  }
  return scene.value === 'tower' ? 'h-80 lg:h-auto lg:flex-1' : 'h-80 lg:h-auto lg:max-h-140 lg:flex-1'
})

async function readTrack() {
  loading.value = true
  problem.value = ''
  try {
    track.value = await callApi<Track>('POST', `/api/v1/activities/${props.activity.id}/track`)
  } catch (error) {
    problem.value = errorMessage(error)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <section
    aria-label="Route and charts"
    class="flex min-h-0 flex-col gap-5"
    :class="{ 'lg:flex-row lg:gap-10': scene === 'tower' }"
  >
    <TreadmillView
      v-if="scene === 'treadmill'"
      :activity="activity"
      :metrics="metrics"
      :points="points"
      :line="lines.find(candidate => candidate.figure === 'pace')"
      :pointed="pointed"
      class="h-64 shrink-0 lg:h-auto lg:min-h-0 lg:flex-1 lg:shrink"
    />
    <JumpRopeView
      v-else-if="scene === 'rope'"
      :jumps="Number(activity.jumps)"
      :metrics="metrics"
      class="lg:min-h-0 lg:flex-1"
    />
    <FloorTower
      v-else-if="scene === 'tower'"
      :metrics="metrics"
      :duration="activity.duration_s"
      :points="points"
      :pointed="pointed"
      class="h-110 lg:h-auto lg:w-80 lg:shrink-0"
    />

    <TrackPrompt
      v-if="track === null"
      :sport="activity.sport"
      :has-route="hasRoute"
      :action="action"
      :loading="loading"
      :problem="problem"
      :class="scene === '' || scene === 'tower' ? 'min-h-80 flex-1' : 'min-h-60 shrink-0'"
      @read="readTrack"
    />
    <template v-else-if="line !== undefined">
      <LazyRouteMap
        v-if="hasMap"
        :points="points"
        :line="line"
        :range="colouredPart"
        :focus="lapPart"
        :pointed="pointed"
        class="h-80 lg:h-auto lg:min-h-0 lg:flex-1"
        @point="point"
      />
      <TrackStrips
        v-model="figure"
        :pointed="pointed"
        :points="points"
        :lines="lines"
        :places="places"
        :range="colouredPart"
        :playing="playing"
        :choosable="hasMap"
        :class="stripsSize"
        @update:pointed="point"
        @play="toggleReplay"
      />
    </template>
    <p
      v-else
      class="text-sm text-muted"
    >
      The file from COROS has no pace, heart rate or height to draw.
    </p>
  </section>
</template>
