// Reads the file with the route and the heart rate from COROS.
export function useTrackFile(track: Ref<Track | null>, activityId: () => string) {
  const loading = ref(false)
  const problem = ref('')

  async function readTrack() {
    loading.value = true
    problem.value = ''
    try {
      track.value = await callApi<Track>('POST', `/api/v1/activities/${activityId()}/track`)
    } catch (error) {
      problem.value = errorMessage(error)
    } finally {
      loading.value = false
    }
  }

  return { loading, problem, readTrack }
}
