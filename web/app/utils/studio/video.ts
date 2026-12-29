export const VIDEO_TYPE = 'video/mp4'
const FRAMES_PER_SECOND = 30
const BEST_BITS = 10_000_000
// A long video stays small enough to send.
const LARGEST_BITS = 60 * 8 * 1_000_000

function bitsPerSecond(seconds: number): number {
  return Math.min(BEST_BITS, Math.round(LARGEST_BITS / seconds))
}

// The graphics card can lose a drawing, like when the device sleeps.
function isLost(canvas: HTMLCanvasElement): boolean {
  const pen = canvas.getContext('2d')
  return pen === null || pen.isContextLost()
}

export async function canMakeVideo(size: PictureSize): Promise<boolean> {
  if (!('VideoEncoder' in window)) {
    return false
  }
  const { canEncodeVideo, Quality } = await import('mediabunny')
  return canEncodeVideo('avc', { width: size.width, height: size.height, quality: new Quality({ bitrate: BEST_BITS }) })
}

// Draws each frame on its own, so a slow phone gives the same video as a fast computer.
export async function makeVideo(scene: StudioScene, onProgress: (share: number) => void, signal: AbortSignal): Promise<Blob> {
  const { BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality } = await import('mediabunny')
  const canvas = document.createElement('canvas')
  const pixels = sizeOf(scene.choices).width
  const { seconds } = scene.choices
  const design = designOf(scene.choices.design)
  drawPicture(canvas, scene, pixels, momentAt(0, seconds, design))

  const target = new BufferTarget()
  const output = new Output({ format: new Mp4OutputFormat(), target })
  const source = new CanvasSource(canvas, { codec: 'avc', quality: new Quality({ bitrate: bitsPerSecond(seconds) }) })
  output.addVideoTrack(source, { frameRate: FRAMES_PER_SECOND })
  await output.start()
  try {
    const frames = seconds * FRAMES_PER_SECOND
    for (let frame = 0; frame < frames; frame++) {
      signal.throwIfAborted()
      const second = frame / FRAMES_PER_SECOND
      drawPicture(canvas, scene, pixels, momentAt(second, seconds, design))
      if (isLost(canvas)) {
        throw new Error('Your device stopped drawing. Please try again.')
      }
      await source.add(second, 1 / FRAMES_PER_SECOND)
      onProgress((frame + 1) / frames)
    }
    await output.finalize()
  } catch (error) {
    await output.cancel()
    throw error
  }
  if (target.buffer === null) {
    throw new Error('The video is empty.')
  }
  return new Blob([target.buffer], { type: VIDEO_TYPE })
}
