export type StudioTone = 'dark' | 'light'

// Everything that one chosen colour gives.
export interface Palette {
  main: string
  // Words on a field of the main colour.
  onMain: string
  // The same colour, strong enough on paper.
  deep: string
  // And light enough in the dark.
  bright: string
  dark: string
  pale: string
}

export interface StudioColours {
  title: string
  number: string
  unit: string
  text: string
  quiet: string
  accent: string
  // Words above the border, where a picture can be darker than below.
  note: string
  artText: string
  artQuiet: string
  art: string
  route: string
  // Of the snow.
  flake: string
  // The beads of the year. A sport keeps its colour in every drawing.
  kinds: Record<Kind, string>
  sparks: string[]
}

export const STUDIO_COLOURS = [
  { name: 'Track', colour: '#d2451e' },
  { name: 'Sun', colour: '#f5a623' },
  { name: 'Lime', colour: '#b7e028' },
  { name: 'Leaf', colour: '#1e8a55' },
  { name: 'Lagoon', colour: '#12a5a0' },
  { name: 'Water', colour: '#2a6fc9' },
  { name: 'Violet', colour: '#6f4bd1' },
  { name: 'Rose', colour: '#dd3f78' },
  { name: 'Sand', colour: '#c9a27c' },
  { name: 'Stone', colour: '#566a6e' },
  { name: 'Ink', colour: '#1d2527' }
]

export const INK = '#151b1d'
export const PAPER = '#f3f5f4'
export const WHITE = '#ffffff'
export const LAMP = '#ffd166'
const QUIET_INK = '#5c6b6d'
const QUIET_WHITE = 'rgb(255 255 255 / 0.72)'
const FAINT_WHITE = 'rgb(255 255 255 / 0.5)'
// Large words need 3, small ones 4.5.
const READABLE = 3
const CLEAR = 4.5
const BRIGHT = 6

function channels(colour: string): [number, number, number] {
  return [parseInt(colour.slice(1, 3), 16) / 255, parseInt(colour.slice(3, 5), 16) / 255, parseInt(colour.slice(5, 7), 16) / 255]
}

function toHex(parts: number[]): string {
  return `#${parts.map(part => Math.round(Math.min(1, Math.max(0, part)) * 255).toString(16).padStart(2, '0')).join('')}`
}

// Between two colours like #ff6b3d. A share of 0 is the first one.
export function mix(one: string, other: string, share: number): string {
  const end = channels(other)
  return toHex(channels(one).map((part, index) => part + (Number(end[index]) - part) * share))
}

// #ff6b3d and 0.4 give #ff6b3d66.
export function withAlpha(colour: string, alpha: number): string {
  return colour + Math.round(alpha * 255).toString(16).padStart(2, '0')
}

function lightOf(colour: string): number {
  const [red, green, blue] = channels(colour).map(part => part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4)
  return 0.2126 * Number(red) + 0.7152 * Number(green) + 0.0722 * Number(blue)
}

// The contrast of the web guidelines, from 1 to 21.
export function contrast(one: string, other: string): number {
  const lights = [lightOf(one), lightOf(other)]
  return (Math.max(...lights) + 0.05) / (Math.min(...lights) + 0.05)
}

// Darker step by step, until it can be read on paper.
function untilClear(colour: string): string {
  let found = colour
  for (let step = 1; step <= 20 && contrast(found, PAPER) < CLEAR; step++) {
    found = mix(colour, INK, step / 20)
  }
  return found
}

// Black on a night is near. Yellow on white is still seen.
export function isNear(one: string, other: string): boolean {
  const end = channels(other)
  return channels(one).every((part, index) => Math.abs(part - Number(end[index])) < 0.13)
}

export function readableOn(colour: string): string {
  return contrast(colour, WHITE) >= READABLE ? WHITE : INK
}

// Lighter without getting pale, as white paint would make it.
function brighter(colour: string, behind: string): string {
  const parts = channels(colour)
  const most = Math.max(...parts)
  const least = Math.min(...parts)
  const middle = (most + least) / 2
  let found = colour
  for (let light = Math.max(0.5, middle); light < 1 && (found === colour || contrast(found, behind) < BRIGHT); light += 0.02) {
    // How far a channel may be from the middle at this lightness.
    const free = Math.min(light, 1 - light)
    const strength = most === least ? 0 : Math.min(1, (most - middle) / Math.min(middle, 1 - middle) * 1.15)
    found = toHex(parts.map(part => light + (most === least ? 0 : (part - middle) / (most - middle)) * free * strength))
  }
  return found
}

const known = new Map<string, Palette>()

export function paletteOf(colour: string): Palette {
  const saved = known.get(colour)
  if (saved !== undefined) {
    return saved
  }
  const dark = mix(colour, '#07090b', 0.88)
  const palette = {
    main: colour,
    onMain: readableOn(colour),
    deep: untilClear(colour),
    bright: brighter(colour, dark),
    dark,
    pale: mix(colour, '#fcfdfd', 0.9)
  }
  known.set(colour, palette)
  return palette
}

// White words on a dark picture or a photo.
export function darkColours({ bright }: Palette): StudioColours {
  // A colour that is nearly white already needs another one beside it.
  const second = contrast(bright, WHITE) < 1.3 ? LAMP : WHITE
  return {
    title: WHITE, number: WHITE, unit: bright, text: WHITE, quiet: QUIET_WHITE, accent: bright, note: bright,
    artText: WHITE, artQuiet: QUIET_WHITE, art: bright, route: bright, flake: WHITE,
    kinds: { run: bright, strength: second, other: FAINT_WHITE },
    sparks: [bright, WHITE, LAMP]
  }
}

export function lightColours({ main, deep }: Palette): StudioColours {
  return {
    title: INK, number: INK, unit: deep, text: INK, quiet: QUIET_INK, accent: deep, note: deep,
    artText: INK, artQuiet: QUIET_INK, art: deep, route: deep, flake: main,
    kinds: { run: deep, strength: INK, other: '#93a5a8' },
    sparks: [deep, '#d99a1c', '#8fa3a6']
  }
}

export function toneColours(palette: Palette, tone: StudioTone): StudioColours {
  return tone === 'dark' ? darkColours(palette) : lightColours(palette)
}

// Drawings that stand on a field of the main colour.
export function artOnMain({ onMain }: Palette): Partial<StudioColours> {
  const quiet = withAlpha(onMain, 0.75)
  return {
    note: onMain, artText: onMain, artQuiet: quiet, art: onMain, route: onMain, flake: onMain,
    kinds: { run: onMain, strength: onMain === WHITE ? INK : WHITE, other: withAlpha(onMain, 0.5) },
    sparks: [onMain, onMain === WHITE ? LAMP : WHITE]
  }
}
