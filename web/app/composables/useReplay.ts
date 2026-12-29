const REPLAY_MS = 15_000

// The pointed place of an activity, moved by hand or by playing it from start to finish.
export function useReplay(places: () => number, length = REPLAY_MS) {
  const pointed = ref<number>()
  const playing = ref(false)
  let frame = 0

  function toggleReplay() {
    if (playing.value) {
      playing.value = false
      cancelAnimationFrame(frame)
      return
    }
    playing.value = true
    const last = places() - 1
    // Continues from the pointed place, except from the end.
    const from = pointed.value === undefined || pointed.value === last ? 0 : pointed.value
    const started = performance.now() - from / last * length
    const move = (now: number) => {
      const share = Math.max(0, (now - started) / length)
      if (share >= 1) {
        playing.value = false
        pointed.value = undefined
        return
      }
      pointed.value = Math.floor(share * last)
      frame = requestAnimationFrame(move)
    }
    frame = requestAnimationFrame(move)
  }

  // Pointing at another place while it plays would be a fight for the runner.
  function point(index: number | undefined) {
    if (!playing.value) {
      pointed.value = index
    }
  }

  onBeforeUnmount(() => cancelAnimationFrame(frame))

  return { pointed, playing, toggleReplay, point }
}
