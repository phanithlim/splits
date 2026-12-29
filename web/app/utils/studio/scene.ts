// Everything that one picture shows.
export interface StudioScene {
  card: StudioCard
  choices: StudioChoices
  // The night map for this size, once it is read.
  streets: ImageBitmap | null
}

// One moment of the video. A picture is its end.
export interface StudioMoment {
  // How much of the way is drawn, from 0 to 1.
  share: number
  // The same, but it only goes on some times a second. For a number that goes up and down.
  calm: number
  // How far the parts are at their places. Always a few seconds, also in a long video.
  start: number
  // Until the way begins.
  secondsLeft: number
  second: number
  // How long the way takes. In a picture it does not matter.
  waySeconds: number
}

// What each drawing step needs.
export interface Drawing extends StudioScene {
  pen: CanvasRenderingContext2D
  // Shadows ignore the scale of the pen, so they need it.
  zoom: number
  size: PictureSize
  design: StudioDesign
  look: StudioLook
  palette: Palette
  colours: StudioColours
  // Only when this template can show one.
  photo: ImageBitmap | null
  moment: StudioMoment
}

export const SHORTEST_VIDEO = 5
export const LONGEST_VIDEO = 120
export const USUAL_SECONDS = 30
export const FINISHED: StudioMoment = { share: 1, calm: 1, start: 1, secondsLeft: 0, second: 7, waySeconds: 0 }
// The way starts after so many seconds, and the parts begin at once.
export const USUAL_START = 0.4
const LONGEST_START = 2.4
const CALM_PER_SECOND = 3
const START_SHARE = 0.35
// At the end the whole picture stays for a while.
const SHORTEST_END = 1.6
const LONGEST_END = 4
const END_SHARE = 0.2
// A steady way is slower only for so long at its start and its finish.
const SPEEDS_UP = 1.2

export function momentAt(second: number, seconds: number, design: StudioDesign): StudioMoment {
  const { wayStarts } = design
  const wayTakes = seconds - wayStarts - Math.min(LONGEST_END, Math.max(SHORTEST_END, seconds * END_SHARE))
  const shareAt = (now: number) => {
    const way = Math.min(1, Math.max(0, (now - wayStarts) / wayTakes))
    return design.isSteady === true ? steady(way, Math.min(0.3, SPEEDS_UP / wayTakes)) : way * way * (3 - 2 * way)
  }
  const startTakes = Math.min(LONGEST_START, seconds * START_SHARE)
  const start = Math.min(1, Math.max(0, (second - wayStarts + USUAL_START) / startTakes))
  const calm = shareAt(Math.floor(second * CALM_PER_SECOND) / CALM_PER_SECOND)
  return { share: shareAt(second), calm, start, secondsLeft: Math.max(0, wayStarts - second), second, waySeconds: wayTakes }
}

// One speed on the whole way, with a short start and finish.
function steady(way: number, ramp: number): number {
  const speed = 1 / (1 - ramp)
  if (way < ramp) {
    return speed * way * way / (2 * ramp)
  }
  if (way > 1 - ramp) {
    return 1 - speed * (1 - way) ** 2 / (2 * ramp)
  }
  return speed * (way - ramp / 2)
}

// From 0 to 1 while the way goes from one share to the other.
export function appear(moment: StudioMoment, from: number, to: number): number {
  return Math.min(1, Math.max(0, (moment.share - from) / (to - from)))
}

// The same numbers each time, so a picture and each frame of a video agree.
export function chance(seed: number): number {
  const value = Math.sin(seed * 12.9898) * 43758.5453
  return value - Math.floor(value)
}
