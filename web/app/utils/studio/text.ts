const DISPLAY = '"Barlow Semi Condensed", sans-serif'
const TEXT = 'Barlow, sans-serif'
const PRINTER = '"DM Mono", monospace'
const PIXELS = '"Press Start 2P", monospace'
const MARKER = '"Caveat Brush", cursive'
const SMALLEST = 0.6

const STUDIO_FONTS = {
  hero: `700 100px ${DISPLAY}`,
  strong: `600 100px ${DISPLAY}`,
  plain: `500 100px ${TEXT}`,
  printed: `500 100px ${PRINTER}`,
  written: `400 100px ${MARKER}`,
  pixel: `400 100px ${PIXELS}`
}
export type StudioFont = keyof typeof STUDIO_FONTS

export interface FittedText {
  text: string
  font: StudioFont
  size: number
  width: number
  // How far the letters go under their line. Khmer goes deep.
  depth: number
}

// A picture is drawn at once, so its letters must be there before.
export async function loadStudioFonts() {
  // Together, and with the usual letters when a font does not arrive.
  await Promise.allSettled(Object.values(STUDIO_FONTS).map(font => document.fonts.load(font)))
}

function useFont(pen: CanvasRenderingContext2D, font: StudioFont, size: number) {
  pen.font = STUDIO_FONTS[font].replace('100px', `${size}px`)
}

function measure(pen: CanvasRenderingContext2D, text: string, font: StudioFont, size: number): FittedText {
  useFont(pen, font, size)
  const measured = pen.measureText(text)
  return { text, font, size, width: measured.width, depth: measured.actualBoundingBoxDescent }
}

// A long text gets smaller first, and is cut only when that is not enough.
export function fitText(pen: CanvasRenderingContext2D, text: string, font: StudioFont, size: number, widest: number): FittedText {
  let fitted = measure(pen, text, font, size)
  if (fitted.width <= widest) {
    return fitted
  }
  // A little less, because letters do not shrink evenly.
  const smaller = Math.max(size * SMALLEST, size * widest / fitted.width * 0.985)
  fitted = measure(pen, text, font, smaller)
  let kept = text
  while (kept.length > 1 && fitted.width > widest) {
    kept = kept.slice(0, -1).trimEnd()
    fitted = measure(pen, `${kept}…`, font, smaller)
  }
  return fitted
}

// The y is the line that the letters stand on.
export function drawText(pen: CanvasRenderingContext2D, fitted: FittedText, x: number, y: number, colour: string, widest?: number) {
  useFont(pen, fitted.font, fitted.size)
  pen.fillStyle = colour
  pen.fillText(fitted.text, x, y, widest)
}
