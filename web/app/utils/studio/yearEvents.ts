// A row holds this many baubles more than the row above it.
const MORE_PER_ROW = 0.85
const DIGITS_WIDTH = 460
const WIDEST_GAP = 0.05

interface DigitSpots {
  key: string
  spots: Spot[]
  gap: number
  height: number
}

// Finding the spots is slow, and a video asks for the same ones in each frame.
let lastDigits: DigitSpots | undefined

// Every day of training is a bauble on the tree, from January at the top to today.
export function treeWidget(drawing: Drawing, year: YearArt, box: Box, low: number): PlacedWidget {
  const { pen, moment, size, zoom } = drawing
  const days = year.months.flatMap(month => month.days).filter(day => day.seconds > 0)
  const height = low - box.y - 30 * size.scale
  const width = Math.min(box.width * 0.86, height * 0.86)
  const rows = Math.max(3, Math.ceil(Math.sqrt(2 * days.length / MORE_PER_ROW)))
  const gap = Math.min(width * 0.86 / (rows * MORE_PER_ROW), height * 0.84 / rows)

  return {
    name: 'art',
    width,
    height,
    x: (size.width - width) / 2,
    y: low - height,
    draw: (x, y) => {
      const middle = x + width / 2
      drawBigPine(drawing, middle, y, width, height)
      const spots: Spot[] = []
      for (let row = 1; row <= rows + 1; row++) {
        const count = Math.max(1, Math.round(row * MORE_PER_ROW))
        const step = width * 0.84 * row / (rows + 1) / count
        for (let place = 0; place < count; place++) {
          spots.push({ x: middle + (place - (count - 1) / 2) * step, y: y + height * (0.06 + 0.84 * row / (rows + 1)) })
        }
      }
      drawBeads(drawing, days, spots, gap * 0.54)

      const shining = appear(moment, 0.86, 1)
      pen.save()
      pen.shadowColor = LAMP
      pen.shadowBlur = (10 + 50 * shining) * zoom
      pen.globalAlpha *= 0.35 + 0.65 * shining
      pen.fillStyle = LAMP
      pen.fill(starPath(middle, y, (24 + 14 * shining) * size.scale))
      pen.restore()
    }
  }
}

function starPath(x: number, y: number, r: number): Path2D {
  const path = new Path2D()
  for (let corner = 0; corner < 10; corner++) {
    const far = corner % 2 === 0 ? r : r * 0.45
    const angle = corner / 10 * Math.PI * 2 - Math.PI / 2
    path.lineTo(x + Math.cos(angle) * far, y + Math.sin(angle) * far)
  }
  path.closePath()
  return path
}

// One bead for each day, one day after the other. A longer day is a larger bead.
function drawBeads({ pen, colours, moment, zoom }: Drawing, days: YearDay[], spots: Spot[], largest: number) {
  const beads: Record<Kind, Path2D> = { run: new Path2D(), strength: new Path2D(), other: new Path2D() }
  const shine = new Path2D()
  const longest = Math.max(1, ...days.map(day => day.seconds))
  const shown = moment.share * (days.length + 6)
  days.forEach((day, index) => {
    const spot = spots[index]
    const [main] = day.parts
    const grown = Math.min(1, Math.max(0, (shown - index) / 6))
    if (spot === undefined || main === undefined || grown === 0) {
      return
    }
    const r = (0.42 + 0.58 * Math.sqrt(day.seconds / longest)) * largest * grown
    beads[main.kind].moveTo(spot.x + r, spot.y)
    beads[main.kind].arc(spot.x, spot.y, r, 0, Math.PI * 2)
    shine.moveTo(spot.x, spot.y - r * 0.4)
    shine.arc(spot.x - r * 0.32, spot.y - r * 0.36, r * 0.24, 0, Math.PI * 2)
  })
  pen.save()
  for (const kind of ['run', 'strength', 'other'] as const) {
    pen.fillStyle = colours.kinds[kind]
    pen.shadowColor = colours.kinds[kind]
    pen.shadowBlur = 14 * zoom
    pen.fill(beads[kind])
  }
  pen.shadowBlur = 0
  pen.fillStyle = 'rgb(255 255 255 / 0.7)'
  pen.fill(shine)
  pen.restore()
}

// Places inside the letters, at least one for each day, from the left to the right.
function findDigits(text: string, count: number): DigitSpots {
  const key = `${text} ${count}`
  if (lastDigits !== undefined && lastDigits.key === key) {
    return lastDigits
  }
  const canvas = document.createElement('canvas')
  canvas.width = DIGITS_WIDTH
  canvas.height = DIGITS_WIDTH / 2
  const pen = canvas.getContext('2d', { willReadFrequently: true })
  const found: DigitSpots = { key, spots: [], gap: 1, height: 1 }
  if (pen === null) {
    return found
  }
  const wide = fitText(pen, text, 'hero', 100, Infinity)
  const letters = 100 * DIGITS_WIDTH / wide.width
  const height = letters * 0.72
  drawText(pen, fitText(pen, text, 'hero', letters, Infinity), 0, height, INK)
  const { data } = pen.getImageData(0, 0, DIGITS_WIDTH, canvas.height)
  let gap = DIGITS_WIDTH * WIDEST_GAP * 0.6
  let spots: Spot[] = []
  while (spots.length < count || spots.length === 0) {
    gap *= 0.97
    spots = []
    for (let x = gap / 2; x < DIGITS_WIDTH; x += gap) {
      for (let y = gap / 2; y < height; y += gap) {
        const alpha = data[(Math.floor(y) * DIGITS_WIDTH + Math.floor(x)) * 4 + 3]
        if (alpha !== undefined && alpha > 128) {
          spots.push({ x, y })
        }
      }
    }
  }
  lastDigits = { key, spots, gap, height }
  return lastDigits
}

// My days of this year build the number of the next one.
export function digitsWidget(drawing: Drawing, year: YearArt, box: Box): PlacedWidget {
  const { pen, card, colours } = drawing
  const days = year.months.flatMap(month => month.days).filter(day => day.seconds > 0)
  const digits = findDigits(String(card.newYear), days.length)
  const scale = Math.min(box.width / DIGITS_WIDTH, box.height / digits.height)
  const width = DIGITS_WIDTH * scale
  const height = digits.height * scale

  return {
    name: 'art',
    width,
    height,
    x: box.x + (box.width - width) / 2,
    y: box.y + (box.height - height) / 2,
    draw: (x, y) => {
      const spots = digits.spots.map(spot => ({ x: x + spot.x * scale, y: y + spot.y * scale }))
      const dark = new Path2D()
      const lamp = digits.gap * scale * 0.38
      for (const spot of spots) {
        dark.moveTo(spot.x + lamp, spot.y)
        dark.arc(spot.x, spot.y, lamp, 0, Math.PI * 2)
      }
      // Lamps that are off, so the number is clear with few days too.
      pen.save()
      pen.globalAlpha *= 0.42
      pen.fillStyle = colours.artQuiet
      pen.fill(dark)
      pen.restore()
      // The free places are spread over all digits, like days of rest.
      const taken = days.map((_, index) => spots[Math.floor(index * spots.length / days.length)]).filter(spot => spot !== undefined)
      drawBeads(drawing, days, taken, digits.gap * scale * 0.56)
    }
  }
}

export interface YearDigits {
  text: string
  x: number
  y: number
  letters: number
}

// The year in two lines, like 20 above 26.
export function yearDigits(year: number, box: Box): { digits: YearDigits[], box: Box } {
  const letters = Math.min(box.height / 1.56, box.width / 1.04)
  const height = letters * 1.56
  const width = letters * 1.04
  const around = { x: box.x + (box.width - width) / 2, y: box.y + (box.height - height) / 2, width, height }
  const text = String(year)
  const digits = [text.slice(0, 2), text.slice(2)].map((part, line) => ({
    text: part, letters, x: around.x, y: around.y + letters * (0.72 + line * 0.84)
  }))
  return { digits, box: around }
}

export function numberWidget({ pen, colours }: Drawing, year: number, box: Box): PlacedWidget {
  const { digits, box: around } = yearDigits(year, box)
  return {
    name: 'art',
    ...around,
    draw: (x, y) => {
      for (const part of digits) {
        drawText(pen, fitText(pen, part.text, 'hero', part.letters, Infinity), x + part.x - around.x, y + part.y - around.y, colours.art)
      }
    }
  }
}
