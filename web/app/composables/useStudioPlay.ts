// Half as often as the screen, which saves the battery. A flight moves everything, so it needs all frames.
const FRAME_MS = 30
const FLIGHT_FRAME_MS = 14
// A slow computer gets fewer frames, so the page itself stays quick.
const SLOW_MS = 9
const LOOK_SECONDS = 4.6

// Plays the video of a template on the page, once or again and again.
export function useStudioPlay(draw: (moment: StudioMoment) => void) {
  const isMoving = ref(false)
  let frame = 0

  function stop() {
    cancelAnimationFrame(frame)
    isMoving.value = false
  }

  // The design is asked for in every frame, as I can choose another one while it plays.
  function play(design: () => DesignName, seconds: () => number, isLoop: boolean) {
    stop()
    isMoving.value = true
    const started = performance.now()
    let last = 0
    let cost = 0
    const next = (now: number) => {
      const second = Math.max(0, now - started) / 1000
      if (!isLoop && second >= seconds()) {
        stop()
        return
      }
      frame = requestAnimationFrame(next)
      const pause = design() === 'flyover' && cost < SLOW_MS ? FLIGHT_FRAME_MS : FRAME_MS
      if (now - last >= pause) {
        last = now
        const before = performance.now()
        draw(momentAt(second % seconds(), seconds(), designOf(design())))
        cost += (performance.now() - before - cost) * 0.1
      }
    }
    frame = requestAnimationFrame(next)
  }

  onBeforeUnmount(stop)

  return { isMoving, play, stop }
}

// A short look at how a template moves, with time for its opening. A flight is only right at its own speed.
export function lookSeconds({ design, seconds }: StudioChoices): number {
  return design === 'flyover' ? seconds : designOf(design).wayStarts + LOOK_SECONDS
}

export function wantsLessMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
