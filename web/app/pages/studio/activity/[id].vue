<script setup lang="ts">
definePageMeta({ fills: true })
useHead({ title: 'Activity - Splits Studio' })

const route = useRoute()
const view = ref<ActivityDetail>()
const track = ref<Track | null>(null)
const problem = ref('')

const { loading, problem: trackProblem, readTrack } = useTrackFile(track, () => String(route.params.id))

const card = computed(() => view.value === undefined ? undefined : activityCard({ ...view.value, track: track.value }))
const missing = computed(() => {
  if (view.value === undefined || track.value !== null) {
    return 0
  }
  const metrics = view.value.detail === null ? [] : view.value.detail.metrics
  return canHaveRoute(view.value.activity, metrics) ? 1 : 0
})

onMounted(async () => {
  try {
    view.value = await callApi<ActivityDetail>('GET', `/api/v1/activities/${route.params.id}`)
    track.value = view.value.track
  } catch (error) {
    problem.value = errorMessage(error)
  }
})
</script>

<template>
  <StudioLoading
    v-if="card === undefined"
    :problem="problem"
  />
  <StudioEditor
    v-else
    :card="card"
    :missing="missing"
    :reading="loading ? 'Reading' : ''"
    :route-problem="trackProblem"
    @read-routes="readTrack"
  />
</template>
