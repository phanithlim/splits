const GRID = 36
const FRAME = 34
const MOST_MARKS = 12
const LINE = 9
const ROOM = 84

// The plan of an engineer: my route with its real width and height, and a table of its figures.
export const blueprintDesign: StudioDesign = {
  name: 'Blueprint',
  style: 'developer',
  look: { colour: '#2a6fc9', tone: 'dark', effect: 'none' },
  drawings: ['plan'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: 0.9,
  colours: (palette, tone) => {
    const colours = toneColours(palette, tone)
    return tone === 'dark' ? { ...colours, unit: WHITE, accent: WHITE, art: WHITE, route: WHITE, note: WHITE } : { ...colours, title: palette.deep, number: palette.deep, text: palette.deep }
  },
  layOut: (drawing) => {
    const { size } = drawing
    const s = size.scale
    const safe = safeBox(drawing)
    const box = { ...safe, x: safe.x + 28, width: safe.width - 56 }
    const words = wordWidgets(drawing, {
      widest: box.width,
      letters: { title: 48, amount: 150, figures: 48, date: 32, place: 34, note: 40, mark: 40 },
      fonts: { title: 'printed', amount: 'printed', figures: 'printed', date: 'printed', place: 'printed', note: 'printed', mark: 'printed' }
    })
    const last = dateRow(drawing, words, box, box.y + box.height - 18 * s)
    const figures = stackUp(drawing, words, ['figures'], box, last.top - 14 * s)
    const middle = figures.widgets.length === 0 ? last.top : figures.top - 44 * s
    const text = stackUp(drawing, words, ['place', 'amount', 'title'], box, middle)
    const top = stackDown(drawing, words, ['note'], box, box.y)
    const table = { ...safe, y: text.top - 38 * s, height: safe.y + safe.height - text.top + 38 * s }
    const free = { ...box, y: top.end, height: Math.max(160, table.y - 30 * s - top.end) }
    const widgets = [planWidget(drawing, free), ...top.widgets, ...text.widgets, ...figures.widgets, ...last.widgets]
    // The lines of the table lie between its rows.
    return { floor: { low: figures.top - 22 * s, rise: last.top + 14 * s - figures.top + 22 * s }, widgets, card: table }
  },
  drawBackground: (drawing, { card, floor }) => {
    const { pen, size, palette, look, moment } = drawing
    const isDark = look.tone === 'dark'
    pen.fillStyle = isDark ? mix(palette.main, palette.dark, 0.5) : '#f8fafb'
    pen.fillRect(0, 0, size.width, size.height)
    const line = isDark ? WHITE : palette.deep
    drawGrid(drawing, line)
    if (card === undefined) {
      return NO_ROOM
    }
    const drawn = slowDown(Math.min(1, moment.start * 1.6))
    pen.strokeStyle = withAlpha(line, 0.75)
    pen.lineWidth = 3
    pen.strokeRect(FRAME, FRAME, size.width - 2 * FRAME, size.height - 2 * FRAME)
    pen.strokeRect(card.x, card.y, card.width * drawn, card.height)
    for (const y of [floor.low, floor.low + floor.rise]) {
      pen.beginPath()
      pen.moveTo(card.x, y)
      pen.lineTo(card.x + card.width * drawn, y)
      pen.stroke()
    }
    return NO_ROOM
  },
  enter: ({ pen, moment }, part) => {
    if (part.name !== 'art') {
      writeOut(pen, part, comeIn(moment, part.name))
    }
  }
}

function drawGrid({ pen, size }: Drawing, colour: string) {
  for (const [step, strength] of [[GRID, 0.07], [GRID * 5, 0.13]] as const) {
    const lines = new Path2D()
    for (let x = size.width / 2 % step; x < size.width; x += step) {
      lines.moveTo(x, 0)
      lines.lineTo(x, size.height)
    }
    for (let y = size.height / 2 % step; y < size.height; y += step) {
      lines.moveTo(0, y)
      lines.lineTo(size.width, y)
    }
    pen.strokeStyle = withAlpha(colour, strength)
    pen.lineWidth = 2
    pen.stroke(lines)
  }
}

function planWidget(drawing: Drawing, box: Box): PlacedWidget {
  const { pen, card, moment, colours, size } = drawing
  const s = size.scale
  const room = ROOM * s
  const { lines, box: around, cell } = routeLines(drawing, { x: box.x + room, y: box.y + 24 * s, width: box.width - 2 * room, height: box.height - room - 24 * s })
  const width = Math.max(3, Math.min(LINE * s, cell * 0.03))
  const [way] = card.ways
  return {
    name: 'art',
    ...box,
    draw: (x, y) => {
      pen.save()
      pen.translate(x - box.x, y - box.y)
      lines.forEach((line, index) => {
        const long = Math.min(0.3, Math.max(0.08, 4 / lines.length))
        const from = index / lines.length * (1 - long)
        const share = lines.length === 1 ? moment.share : appear(moment, from, from + long)
        const shown = partOfLine(line, share)
        if (shown.length > 1) {
          strokeLine(drawing, smoothPath(shown), width, colours.route)
          drawHead(drawing, shown[shown.length - 1], colours.route, share, width * 1.8)
        }
      })
      const [line] = lines
      if (lines.length === 1 && line !== undefined && way !== undefined) {
        drawMarks(drawing, line, around)
        drawMeasures(drawing, way.route, around)
      }
      pen.restore()
    }
  }
}

// The kilometres are short lines across the route.
function drawMarks({ pen, card, moment, colours, size }: Drawing, line: Spot[], around: Box) {
  const s = size.scale
  const middle = middleOf(around)
  const step = [1, 2, 5, 10, 20].find(km => card.kilometres / km <= MOST_MARKS)
  pen.strokeStyle = colours.route
  pen.lineWidth = 4 * s
  for (let km = 0; step !== undefined && km < card.kilometres; km += step) {
    const at = km / card.kilometres
    const way = partOfLine(line, Math.max(0.004, at))
    const spot = way[way.length - 1]
    const before = way[Math.max(0, way.length - 3)]
    if (spot === undefined || before === undefined || moment.share < at || moment.share === 0) {
      return
    }
    const long = Math.max(0.01, Math.hypot(spot.x - before.x, spot.y - before.y))
    const side = { x: (before.y - spot.y) / long, y: (spot.x - before.x) / long }
    // Outside of the loop.
    const isOutside = side.x * (spot.x - middle.x) + side.y * (spot.y - middle.y) >= 0
    const out = isOutside ? 1 : -1
    pen.beginPath()
    pen.moveTo(spot.x - side.x * 14 * s, spot.y - side.y * 14 * s)
    pen.lineTo(spot.x + side.x * 14 * s, spot.y + side.y * 14 * s)
    pen.stroke()
    const text = fitText(pen, km === 0 ? 'START' : String(km), 'printed', 28 * s, Infinity)
    const far = 34 * s
    const place = km === 0 ? clearPlace(line, spot, text.width / 2 + 24 * s, far) : { x: spot.x + side.x * out * far, y: spot.y + side.y * out * far }
    drawText(pen, text, place.x - text.width / 2, place.y + 10 * s, colours.quiet)
  }
}

// The side of a spot with the most room between a word and the line.
function clearPlace(line: Spot[], spot: Spot, wide: number, high: number): Spot {
  const places = [{ x: wide, y: 0 }, { x: -wide, y: 0 }, { x: wide, y: -high }, { x: -wide, y: -high }].map(step => ({ x: spot.x + step.x, y: spot.y + step.y }))
  const roomAt = (place: Spot) => Math.min(...line.map(({ x, y }) => Math.hypot(Math.max(0, Math.abs(x - place.x) - wide * 0.8), y - place.y)))
  return places.reduce((best, place) => roomAt(place) > roomAt(best) ? place : best)
}

function metresText(metres: number): string {
  return metres < 1000 ? `${Math.round(metres / 10) * 10} m` : `${(metres / 1000).toFixed(2)} km`
}

// How wide and how high the route is on the ground.
function drawMeasures({ pen, moment, colours, size }: Drawing, route: Spot[], around: Box) {
  const s = size.scale
  const xs = route.map(spot => spot.x)
  const ys = route.map(spot => spot.y)
  const [start] = route
  const share = slowDown(Math.min(1, moment.start * 1.4))
  if (start === undefined || share === 0) {
    return
  }
  const wide = metresText((Math.max(...xs) - Math.min(...xs)) * metresPerStep(start))
  const high = metresText((Math.max(...ys) - Math.min(...ys)) * metresPerStep(start))
  drawMeasure(pen, { x: around.x + around.width / 2, y: around.y + around.height + 52 * s }, around.width * share, 0, wide, colours.quiet, s)
  drawMeasure(pen, { x: around.x - 52 * s, y: around.y + around.height / 2 }, around.height * share, -Math.PI / 2, high, colours.quiet, s)
}

// A line with an arrow at both ends and its length in the middle.
function drawMeasure(pen: CanvasRenderingContext2D, middle: Spot, long: number, turn: number, words: string, colour: string, s: number) {
  const text = fitText(pen, words, 'printed', 28 * s, Infinity)
  const half = long / 2
  const gap = text.width / 2 + 14 * s
  pen.save()
  pen.translate(middle.x, middle.y)
  pen.rotate(turn)
  pen.strokeStyle = colour
  pen.lineWidth = 3
  pen.beginPath()
  for (const side of [-1, 1]) {
    pen.moveTo(side * half, -16 * s)
    pen.lineTo(side * half, 16 * s)
    if (half > gap) {
      pen.moveTo(side * gap, 0)
      pen.lineTo(side * half, 0)
      pen.moveTo(side * (half - 14 * s), -8 * s)
      pen.lineTo(side * half, 0)
      pen.lineTo(side * (half - 14 * s), 8 * s)
    }
  }
  pen.stroke()
  drawText(pen, text, -text.width / 2, half > gap ? 9 * s : 42 * s, colour)
  pen.restore()
}
