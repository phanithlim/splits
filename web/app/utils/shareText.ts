const DISPLAY = '"Barlow Semi Condensed", sans-serif'
const TEXT = 'Barlow, sans-serif'
const SMALLEST = 0.6

export const SHARE_FONTS = {
  hero: `700 100px ${DISPLAY}`,
  strong: `600 100px ${DISPLAY}`,
  plain: `500 100px ${TEXT}`
}
export type ShareFont = keyof typeof SHARE_FONTS

// A picture is drawn at once, so its letters must be there before.
export async function loadShareFonts() {
  for (const font of Object.values(SHARE_FONTS)) {
    await document.fonts.load(font)
  }
}

function useFont(pen: CanvasRenderingContext2D, font: ShareFont, size: number) {
  pen.font = SHARE_FONTS[font].replace('100px', `${size}px`)
}

export function textWidth(pen: CanvasRenderingContext2D, text: string, font: ShareFont, size: number): number {
  useFont(pen, font, size)
  return pen.measureText(text).width
}

// A long text gets smaller first, and is cut only when that is not enough.
export function drawText(pen: CanvasRenderingContext2D, text: string, x: number, y: number, font: ShareFont, size: number, widest: number) {
  const width = textWidth(pen, text, font, size)
  if (width <= widest) {
    pen.fillText(text, x, y)
    return
  }
  const smaller = Math.max(size * SMALLEST, size * widest / width)
  let shown = text
  while (shown.length > 1 && textWidth(pen, shown, font, smaller) > widest) {
    shown = `${shown.replace(/…$/, '').slice(0, -1).trimEnd()}…`
  }
  useFont(pen, font, smaller)
  pen.fillText(shown, x, y)
}
