const WINDOW = 24
const STREET = 0.42
const FAR_HOUSES = 34
const STARS = 90

// A street at night. Each kilometre, day or month is a house, and its lights go on one after the other.
export const cityDesign: StudioDesign = {
  name: 'City',
  style: 'graph',
  look: { colour: '#12a5a0', tone: 'dark', effect: 'none' },
  drawings: ['city'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone) => toneColours(palette, tone),
  layOut: (drawing) => {
    const { size } = drawing
    const s = size.scale
    const box = safeBox(drawing)
    const words = wordWidgets(drawing, { letters: { title: 64, amount: 210, figures: 58, note: 48 } })
    const text = stackDown(drawing, words, ['title', 'amount', 'figures', 'place', 'note'], box, box.y)
    const foot = dateRow(drawing, words, box, box.y + box.height)
    const top = text.end + 90 * s
    const street = foot.widgets.length === 0 ? size.height - size.bottom * STREET : foot.top + 10 * s
    const houses = { x: 0, y: top, width: size.width, height: Math.max(200, street - top) }
    return { floor: { low: street, rise: 0 }, widgets: [cityWidget(drawing, houses), ...text.widgets, ...foot.widgets], card: houses }
  },
  drawBackground: (drawing, { floor, card }) => {
    const { pen, size, palette, look } = drawing
    const isDark = look.tone === 'dark'
    const sky = pen.createLinearGradient(0, 0, 0, floor.low)
    sky.addColorStop(0, isDark ? palette.dark : palette.pale)
    sky.addColorStop(1, isDark ? mix(palette.dark, palette.main, 0.55) : mix(palette.pale, palette.main, 0.38))
    pen.fillStyle = sky
    pen.fillRect(0, 0, size.width, size.height)
    if (isDark) {
      pen.fillStyle = withAlpha(WHITE, 0.5)
      for (let star = 0; star < STARS; star++) {
        pen.fillRect(chance(star + 7) * size.width, chance(star + 107) * floor.low * 0.7, 3, 3)
      }
    }
    if (card !== undefined) {
      drawFarHouses(drawing, card)
    }
    pen.fillStyle = isDark ? mix(palette.dark, '#000000', 0.35) : palette.pale
    pen.fillRect(0, floor.low, size.width, size.height - floor.low)
    return NO_ROOM
  },
  // The words come on like a sign over a shop.
  enter: ({ pen, moment }, part) => {
    if (part.name !== 'art') {
      const share = comeIn(moment, part.name)
      const isOff = share < 0.3 || (share > 0.45 && share < 0.55)
      pen.globalAlpha *= isOff ? 0.12 : 1
    }
  }
}

// The skyline behind the street is my effort.
function drawFarHouses({ pen, card: { effort }, size, palette, look }: Drawing, box: Box) {
  const wide = size.width / FAR_HOUSES
  pen.fillStyle = look.tone === 'dark' ? mix(palette.dark, palette.main, 0.3) : mix(palette.pale, palette.main, 0.22)
  for (let house = 0; house < FAR_HOUSES; house++) {
    const high = (0.3 + highAt(effort, (house + 0.5) / FAR_HOUSES) * 0.62) * box.height
    pen.fillRect(house * wide, box.y + box.height - high, wide + 1, high)
  }
}

function cityWidget(drawing: Drawing, box: Box): PlacedWidget {
  const { pen, card, size, moment, palette, look } = drawing
  const s = size.scale
  const isDark = look.tone === 'dark'
  const levels = levelsOf(card, 9)
  const best = bestPart(levels)
  const edge = 24
  const column = (box.width - 2 * edge) / levels.length
  const gap = Math.min(16, column * 0.1)
  const letters = Math.min(40 * s, column * 0.4)
  const wall = isDark ? mix(palette.dark, '#000000', 0.35) : mix(palette.deep, INK, 0.25)
  const strong = isDark ? palette.bright : palette.main
  return {
    name: 'art',
    ...box,
    draw: (x, y) => {
      levels.forEach((level, index) => {
        const from = index / levels.length * 0.5
        const grown = slowDown(appear(moment, from, from + 0.25))
        const isBest = index === best
        const full = level.value === '' && level.name !== '' ? 0.07 : 0.24 + level.high * 0.68
        const house = { x: x + edge + index * column + gap / 2, y: 0, width: column - gap, height: full * box.height * grown }
        house.y = y + box.height - house.height
        if (grown === 0) {
          return
        }
        pen.fillStyle = isBest ? strong : wall
        pen.fillRect(house.x, house.y, house.width, house.height)
        drawRoof(pen, house, index, isBest)
        drawWindows(drawing, house, { index, high: level.high, isBest, from: from + 0.2 }, letters * 1.9)
        const strength = pen.globalAlpha
        pen.globalAlpha *= appear(moment, from + 0.2, from + 0.3)
        const value = fitText(pen, column < 130 * s ? withoutUnit(level.value) : level.value, 'strong', letters, column - 4)
        drawText(pen, value, house.x + (house.width - value.width) / 2, house.y - 40 * s, isDark ? WHITE : INK)
        const name = fitText(pen, level.short, 'strong', letters * 0.92, house.width - 6)
        drawText(pen, name, house.x + (house.width - name.width) / 2, y + box.height - letters * 0.55, readableOn(isBest ? strong : wall))
        pen.globalAlpha = strength
      })
    }
  }
}

// An antenna, a tank or a small upper floor, so no house is like the next.
function drawRoof(pen: CanvasRenderingContext2D, { x, y, width }: Box, index: number, isBest: boolean) {
  const kind = Math.floor(chance(index + 31) * 3)
  if (isBest || kind === 0) {
    pen.fillRect(x + width * 0.24 - 2, y - 26, 5, 26)
    pen.fillRect(x + width * 0.24 - 9, y - 16, 19, 4)
  } else if (kind === 1) {
    pen.fillRect(x + width * 0.6, y - 16, width * 0.26, 16)
  } else {
    pen.fillRect(x + width * 0.12, y - 10, width * 0.76, 10)
  }
}

interface HouseLights {
  index: number
  high: number
  isBest: boolean
  from: number
}

// More effort means more lights.
function drawWindows({ pen, size, moment, palette, look }: Drawing, house: Box, { index, high, isBest, from }: HouseLights, foot: number) {
  const step = WINDOW * size.scale
  const columns = Math.max(1, Math.floor((house.width - 10) / step))
  const left = house.x + (house.width - columns * step) / 2
  const rows = Math.floor((house.height - foot - 10) / (step * 1.25))
  const isDark = look.tone === 'dark'
  const lit = new Path2D()
  const off = new Path2D()
  const shown = appear(moment, from, from + 0.3)
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const seed = index * 911 + row * 37 + column * 7
      const isLit = chance(seed) < 0.2 + high * 0.6 && chance(seed + 5) <= shown
      const path = isLit ? lit : off
      path.rect(left + column * step + step * 0.2, house.y + 12 + row * step * 1.25, step * 0.6, step * 0.72)
    }
  }
  const glass = readableOn(isBest ? (isDark ? palette.bright : palette.main) : palette.dark)
  pen.fillStyle = withAlpha(glass, 0.12)
  pen.fill(off)
  pen.fillStyle = isBest ? withAlpha(glass, 0.85) : LAMP
  pen.fill(lit)
}
