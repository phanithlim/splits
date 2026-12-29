const STARS = 70
const SNOW = { top: '#ffffff', low: '#dbe7ef' }
const PINE = { light: '#2c6b4f', dark: '#123a2d' }
const HAT = '#d8323a'
const SANTA = '#c4262e'
// Where the pines stand, from the left to the right, and how large they are. The middle stays free.
const PINES: { at: number, high: number }[] = [
  { at: 0.02, high: 190 }, { at: 0.1, high: 250 }, { at: 0.19, high: 165 }, { at: 0.27, high: 105 },
  { at: 0.72, high: 95 }, { at: 0.8, high: 175 }, { at: 0.9, high: 265 }, { at: 0.985, high: 180 }
]

// A night in the snow, or a clear winter day. My effort is the hill.
export const christmasDesign: StudioDesign = {
  name: 'Christmas',
  style: 'festive',
  look: { colour: '#2a6fc9', tone: 'dark', effect: 'snow' },
  drawings: ['tree', 'route', 'athlete', 'sports', 'medals', 'days', 'none'],
  line: 'lamps',
  hasEffort: true,
  takesPhoto: false,
  size: null,
  greeting: () => 'Merry Christmas',
  wayStarts: USUAL_START,
  colours: (palette, tone) => {
    const isDark = tone === 'dark'
    // Dark words on the snow, and those in the sky follow its light.
    const sky = isDark ? { artText: WHITE, artQuiet: withAlpha(WHITE, 0.75), art: WHITE, note: WHITE } : { artText: INK, artQuiet: palette.deep, art: palette.deep, note: SANTA }
    return {
      ...lightColours(palette), ...sky, unit: SANTA, accent: SANTA, route: LAMP, flake: WHITE,
      kinds: { run: '#f0484e', strength: LAMP, other: '#a5dcff' },
      sparks: isDark ? [LAMP, WHITE, '#f0484e'] : [SANTA, '#c98a10', palette.deep]
    }
  },
  layOut: drawing => wordsBelow(drawing, 0.11, 'middle', { letters: { note: 92 }, fonts: { note: 'hero' } }),
  drawBackground: (drawing, { floor }) => {
    drawChristmas(drawing, floor)
    return NO_ROOM
  },
  // The words come down like snow.
  enter: ({ pen, moment }, part) => {
    const share = comeIn(moment, part.name)
    if (part.name !== 'art' && share < 1) {
      const rest = 1 - slowDown(share)
      pen.globalAlpha *= Math.min(1, share * 2)
      turnAround(pen, middleOf(part), Math.sin(share * Math.PI * 2) * rest * 0.12)
      pen.translate(Math.sin(share * Math.PI * 3) * rest * 60, -rest * 280)
    }
  }
}

function drawChristmas(drawing: Drawing, { low, rise }: PictureFloor) {
  const { pen, size, look, palette, zoom, moment } = drawing
  const isDark = look.tone === 'dark'
  const sky = pen.createLinearGradient(0, 0, 0, low)
  sky.addColorStop(0, isDark ? palette.dark : mix(palette.main, WHITE, 0.42))
  sky.addColorStop(1, isDark ? mix(palette.dark, palette.main, 0.62) : mix(palette.main, WHITE, 0.86))
  pen.fillStyle = sky
  pen.fillRect(0, 0, size.width, size.height)
  if (isDark) {
    drawStars(drawing, low)
  }

  // The moon, or the low sun of the winter.
  const light = isDark ? '#fdf4d7' : '#fff2b8'
  pen.save()
  pen.fillStyle = light
  pen.shadowColor = light
  pen.shadowBlur = 90 * zoom
  pen.beginPath()
  pen.arc(size.width * 0.83, size.top + 210 * size.scale, 62 * size.scale, 0, Math.PI * 2)
  pen.fill()
  pen.restore()

  if (moment.share < 1) {
    drawSleigh(drawing)
  }

  // A second hill far away.
  const far = Array.from({ length: 9 }, (_, index) => ({
    x: index / 8 * size.width,
    y: low - rise * (0.95 + 0.35 * Math.sin(index * 1.7 + 1))
  }))
  fillHill(drawing, far, mix(palette.main, WHITE, isDark ? 0.35 : 0.68))

  const hill = floorEffort(drawing).map(point => ({ x: point.at * size.width, y: low - point.high * rise }))
  for (const [index, pine] of PINES.entries()) {
    const x = pine.at * size.width
    drawPine(drawing, x, hillAt(hill, x) + 16, pine.high * size.scale, index)
  }
  const snow = pen.createLinearGradient(0, low - rise, 0, size.height)
  snow.addColorStop(0, SNOW.top)
  snow.addColorStop(1, SNOW.low)
  fillHill(drawing, hill, snow)
  if (lampPlace(drawing) === 'effort') {
    drawLamps(drawing, hill)
  }
}

export function drawStars({ pen, size, moment }: Drawing, low: number) {
  pen.save()
  pen.fillStyle = WHITE
  for (let star = 0; star < STARS; star++) {
    pen.globalAlpha = 0.25 + 0.5 * chance(star + 700) * (0.6 + 0.4 * Math.sin(moment.second * 1.6 + star))
    pen.beginPath()
    pen.arc(chance(star + 500) * size.width, chance(star + 600) * low * 0.85, 1.2 + chance(star + 800) * 2, 0, Math.PI * 2)
    pen.fill()
  }
  pen.restore()
}

function hillAt(hill: Spot[], x: number): number {
  const near = hill.reduce((one, other) => Math.abs(other.x - x) < Math.abs(one.x - x) ? other : one)
  return near.y
}

export function fillHill({ pen, size }: Drawing, hill: Spot[], colour: string | CanvasGradient) {
  const path = smoothPath(hill)
  path.lineTo(size.width, size.height)
  path.lineTo(0, size.height)
  path.closePath()
  pen.fillStyle = colour
  pen.fill(path)
}

// Branches in a zigzag, from the top down the right side and up the left side.
export function pinePath(x: number, top: number, width: number, height: number, floors: number): Path2D {
  const path = new Path2D()
  path.moveTo(x, top)
  for (const side of [1, -1]) {
    for (let step = 0; step < floors; step++) {
      const floor = side === 1 ? step + 1 : floors - step
      const y = top + floor / floors * height
      const tip = x + side * width / 2 * floor / floors
      const stem = x + side * width / 2 * floor / floors * 0.62
      const lift = height / floors * 0.16
      if (side === 1) {
        path.lineTo(tip, y)
        path.quadraticCurveTo((tip + stem) / 2, y + lift, stem, y - lift)
      } else {
        path.lineTo(stem, y - lift)
        path.quadraticCurveTo((tip + stem) / 2, y + lift, tip, y)
      }
    }
  }
  path.closePath()
  return path
}

function drawPine(drawing: Drawing, x: number, low: number, height: number, index: number) {
  const { pen, moment, size } = drawing
  const width = height * 0.62
  const top = low - height
  const shade = pen.createLinearGradient(x - width / 2, 0, x + width / 2, 0)
  shade.addColorStop(0, PINE.light)
  shade.addColorStop(1, PINE.dark)
  pen.fillStyle = '#4a3527'
  pen.fillRect(x - height * 0.035, low - height * 0.12, height * 0.07, height * 0.14)
  pen.fillStyle = shade
  pen.fill(pinePath(x, top, width, height * 0.92, 4))
  pen.save()
  pen.clip(pinePath(x, top, width, height * 0.92, 4))
  // Snow on the top of each floor of branches.
  pen.fillStyle = 'rgb(255 255 255 / 0.85)'
  for (let floor = 0; floor < 4; floor++) {
    const y = top + floor / 4 * height * 0.92
    const half = width / 2 * (floor / 4 + 0.12)
    pen.beginPath()
    pen.ellipse(x - half * 0.2, y + height * 0.015, half * 0.85, height * 0.045, -0.12, 0, Math.PI * 2)
    pen.fill()
  }
  pen.restore()
  // The lamps go on when my way has come this far.
  if (moment.share >= x / size.width * 0.9) {
    const line = Array.from({ length: 7 }, (_, step) => {
      const down = 0.2 + step * 0.11
      const side = (step + index) % 2 === 0 ? 1 : -1
      return { x: x + side * width / 2 * down * 0.62, y: top + down * height * 0.9 }
    })
    drawLamps(drawing, line, height / 330)
  }
}

export function drawBigPine({ pen }: Drawing, x: number, top: number, width: number, height: number) {
  const shade = pen.createLinearGradient(x - width / 2, 0, x + width / 2, 0)
  shade.addColorStop(0, PINE.light)
  shade.addColorStop(1, PINE.dark)
  pen.fillStyle = '#4a3527'
  pen.fillRect(x - width * 0.05, top + height * 0.9, width * 0.1, height * 0.13)
  pen.fillStyle = shade
  pen.fill(pinePath(x, top, width, height * 0.95, 7))
}

// On the head of an athlete, in the box of 32 by 32 of the figures.
export function drawSantaHat(pen: CanvasRenderingContext2D, head: Spot) {
  const { x, y } = head
  pen.fillStyle = HAT
  pen.beginPath()
  pen.moveTo(x - 3, y - 1.8)
  pen.quadraticCurveTo(x - 1.6, y - 6.6, x + 1.6, y - 6.4)
  pen.quadraticCurveTo(x + 4.4, y - 6, x + 4.9, y - 3.4)
  pen.quadraticCurveTo(x + 3.4, y - 4.4, x + 2.9, y - 1.8)
  pen.closePath()
  pen.fill()
  pen.strokeStyle = '#ffffff'
  pen.lineCap = 'round'
  pen.lineWidth = 1.7
  pen.beginPath()
  pen.moveTo(x - 2.9, y - 1.7)
  pen.lineTo(x + 2.9, y - 1.7)
  pen.stroke()
  pen.fillStyle = '#ffffff'
  pen.beginPath()
  pen.arc(x + 5, y - 3, 1.15, 0, Math.PI * 2)
  pen.fill()
}
