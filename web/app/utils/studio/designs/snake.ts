const CELLS = 25
const SMALLEST = 5
const LARGEST = 34
const FRAME = 10

// The game of an old phone: my route is the snake, and each kilometre is something it ate.
export const snakeDesign: StudioDesign = {
  name: 'Snake',
  style: 'game',
  look: { colour: '#b7e028', tone: 'light', effect: 'none' },
  drawings: ['snake'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone) => {
    const ink = inkOf(palette, tone)
    const quiet = withAlpha(ink, 0.72)
    return { ...toneColours(palette, tone), title: ink, number: ink, unit: ink, text: ink, quiet, accent: ink, note: ink, artText: ink, artQuiet: quiet, art: ink, route: ink, flake: ink }
  },
  layOut: (drawing) => {
    const { size } = drawing
    const s = size.scale
    const box = safeBox(drawing)
    const words = wordWidgets(drawing, {
      letters: { title: 38, amount: 104, figures: 36, date: 24, place: 28, note: 30, mark: 30 },
      fonts: { title: 'pixel', amount: 'pixel', figures: 'pixel', date: 'pixel', place: 'pixel', note: 'pixel', mark: 'pixel' }
    })
    const top = stackDown(drawing, words, ['title', 'amount', 'note'], box, box.y)
    const row = dateRow(drawing, words, box, box.y + box.height)
    const foot = stackUp(drawing, words, ['place', 'figures'], box, row.top)
    const field = { ...box, y: top.end + 6 * s, height: Math.max(200, foot.top - 56 * s - top.end - 6 * s) }
    return { floor: { low: field.y + field.height, rise: 0 }, widgets: [snakeWidget(drawing, field), ...top.widgets, ...row.widgets, ...foot.widgets] }
  },
  drawBackground: ({ pen, size, palette, look }) => {
    pen.fillStyle = glassOf(palette, look.tone)
    pen.fillRect(0, 0, size.width, size.height)
    // The fine squares of the glass.
    const lines = new Path2D()
    for (let x = 0; x < size.width; x += 12) {
      lines.rect(x, 0, 1.5, size.height)
    }
    for (let y = 0; y < size.height; y += 12) {
      lines.rect(0, y, size.width, 1.5)
    }
    pen.fillStyle = withAlpha(inkOf(palette, look.tone), 0.06)
    pen.fill(lines)
    return NO_ROOM
  },
  // The screen is built in rows of squares.
  enter: ({ pen, moment }, part) => {
    if (part.name !== 'art') {
      const share = comeIn(moment, part.name)
      riseUp(pen, part, Math.floor(share * 6) / 6)
    }
  }
}

function glassOf(palette: Palette, tone: StudioTone): string {
  return tone === 'dark' ? palette.dark : mix(palette.main, '#dfe6c8', 0.45)
}

function inkOf(palette: Palette, tone: StudioTone): string {
  return tone === 'dark' ? palette.bright : mix(palette.dark, '#000000', 0.2)
}

const known = new WeakMap<Spot[], { cell: number, cells: Spot[] }>()

// The squares that a line goes through. Two of them always share a side.
function cellsOf(line: Spot[], cell: number): Spot[] {
  const saved = known.get(line)
  if (saved !== undefined && saved.cell === cell) {
    return saved.cells
  }
  const cells: Spot[] = []
  for (const spot of line) {
    const next = { x: Math.floor(spot.x / cell), y: Math.floor(spot.y / cell) }
    let last = cells[cells.length - 1]
    while (last !== undefined && (last.x !== next.x || last.y !== next.y)) {
      const isAcross = last.x !== next.x
      last = isAcross ? { x: last.x + Math.sign(next.x - last.x), y: last.y } : { x: last.x, y: last.y + Math.sign(next.y - last.y) }
      cells.push(last)
    }
    if (last === undefined) {
      cells.push(next)
    }
  }
  known.set(line, { cell, cells })
  return cells
}

function snakeWidget(drawing: Drawing, field: Box): PlacedWidget {
  const { pen, moment, colours, size } = drawing
  const s = size.scale
  const inset = 56 * s
  const { lines, times, cell: room } = routeLines(drawing, { x: field.x + inset, y: field.y + inset, width: field.width - 2 * inset, height: field.height - 2 * inset })
  const cell = Math.round(Math.min(LARGEST, Math.max(SMALLEST, room / CELLS)))
  return {
    name: 'art',
    ...field,
    draw: (x, y) => {
      pen.strokeStyle = colours.art
      pen.lineWidth = FRAME * s
      pen.strokeRect(x + FRAME * s / 2, y + FRAME * s / 2, field.width - FRAME * s, field.height - FRAME * s)
      pen.save()
      pen.translate(x - field.x, y - field.y)
      lines.forEach((line, index) => {
        const long = Math.min(0.3, Math.max(0.08, 4 / lines.length))
        const from = index / lines.length * (1 - long)
        const share = lines.length === 1 ? moment.share : appear(moment, from, from + long)
        drawSnake(drawing, cellsOf(line, cell), cell, share, lines.length === 1)
        const count = Number(times[index])
        if (count > 1 && share === 1 && room * 0.12 > 16) {
          const spot = emptiestSpot(line)
          const text = fitText(pen, `x${count}`, 'pixel', Math.min(48 * s, room * 0.12), Infinity)
          drawText(pen, text, spot.x - text.width / 2, spot.y + text.size / 2, colours.art)
        }
      })
      pen.restore()
    }
  }
}

function drawSnake({ pen, card, colours, moment, palette, look }: Drawing, cells: Spot[], cell: number, share: number, isSingle: boolean) {
  const shown = Math.max(1, Math.round(cells.length * share))
  const food = new Set<number>()
  for (let km = 1; isSingle && km < card.kilometres; km++) {
    food.add(Math.round(km / card.kilometres * (cells.length - 1)))
  }
  const body = new Path2D()
  const eaten = new Path2D()
  const square = (path: Path2D, spot: Spot, part: number) => {
    const large = cell * part
    path.rect((spot.x + 0.5) * cell - large / 2, (spot.y + 0.5) * cell - large / 2, large, large)
  }
  cells.forEach((spot, index) => {
    if (index < shown && share > 0) {
      square(body, spot, food.has(index) ? 1.5 : 0.86)
      if (food.has(index)) {
        square(eaten, spot, 0.62)
      }
    } else if (food.has(index) && Math.floor(moment.second * 4) % 3 !== 0) {
      square(body, spot, 0.7)
    }
  })
  pen.fillStyle = colours.art
  pen.fill(body)
  pen.fillStyle = glassOf(palette, look.tone)
  pen.fill(eaten)
  const head = cells[shown - 1]
  const neck = cells[shown - 2]
  if (head === undefined || neck === undefined || share === 0 || cell < 9) {
    return
  }
  // The eyes look where it goes.
  const ahead = { x: head.x - neck.x, y: head.y - neck.y }
  const middle = { x: (head.x + 0.5 + ahead.x * 0.2) * cell, y: (head.y + 0.5 + ahead.y * 0.2) * cell }
  pen.fillStyle = colours.art
  pen.fillRect(middle.x - cell * 0.9, middle.y - cell * 0.9, cell * 1.8, cell * 1.8)
  pen.fillStyle = glassOf(palette, look.tone)
  for (const side of [-1, 1]) {
    pen.fillRect(middle.x + (ahead.x * 0.3 - ahead.y * side * 0.42) * cell - cell * 0.18, middle.y + (ahead.y * 0.3 + ahead.x * side * 0.42) * cell - cell * 0.18, cell * 0.36, cell * 0.36)
  }
}
