const CROOKED = -0.035
const CORNER = 26
const HOLE = 13
const INSET = 46
const STEPS_PER_SECOND = 2.7
const JUMP = 26
const ROLL = 0.016

// The number that is pinned on a shirt before a race.
export const bibDesign: StudioDesign = {
  name: 'Race bib',
  style: 'thing',
  look: { colour: '#2a6fc9', tone: 'light', effect: 'none' },
  drawings: ['route', 'athlete', 'none'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone) => ({
    ...toneColours(palette, tone),
    title: tone === 'dark' ? palette.onMain : WHITE,
    note: tone === 'dark' ? WHITE : palette.onMain,
    flake: tone === 'dark' ? WHITE : palette.onMain
  }),
  layOut: (drawing) => {
    const { size, look } = drawing
    const s = size.scale
    const safe = safeBox(drawing)
    const hasArt = look.drawing !== 'none'
    const card = { ...safe, x: safe.x - 26, width: safe.width + 52 }
    const inner = { ...card, x: card.x + 64, width: card.width - 128 }
    const words = wordWidgets(drawing, { widest: inner.width, letters: { amount: 400, title: 74 }, fonts: { title: 'hero' }, figures: hasArt ? 'stack' : 'columns' })
    const note = stackDown(drawing, words, ['note'], safe, safe.y, 'middle')
    const band = 150 * s
    const strip = 116 * s
    const number = words.amount === undefined ? 0 : words.amount.height + 64 * s
    const place = words.place === undefined ? 0 : words.place.height + 40 * s
    const figures = words.figures === undefined ? 0 : words.figures.height
    const free = safe.y + safe.height - note.end
    const others = band + strip + number + place + 120 * s
    const row = hasArt ? Math.min(Math.max(figures, 520 * s), free - others) : figures
    card.height = others + row
    card.y = note.end + (free - card.height) / 2

    const widgets: PlacedWidget[] = []
    if (words.title !== undefined) {
      widgets.push(inMiddle({ ...card, height: band }, words.title))
    }
    let y = card.y + band + 60 * s
    if (words.amount !== undefined) {
      widgets.push(placed(words.amount, card.x + (card.width - words.amount.width) / 2, y))
      y += number
    }
    if (words.place !== undefined) {
      widgets.push(placed(words.place, card.x + (card.width - words.place.width) / 2, y))
      y += place
    }
    const wide = figures === 0 ? inner.width : inner.width * 0.56
    const floor = { low: y + row, rise: 0 }
    const art = artWidget(drawing, { x: inner.x, y, width: wide, height: row }, floor)
    if (art !== undefined) {
      widgets.unshift(art)
    }
    if (words.figures !== undefined) {
      const x = hasArt ? inner.x + wide + 50 * s : inner.x
      widgets.push(placed(words.figures, x, y + (row - figures) / 2))
    }
    const last = dateRow(drawing, words, { ...inner, x: inner.x + INSET, width: inner.width - 2 * INSET }, card.y + card.height - (strip - 40 * s) / 2)
    const all = [...widgets, ...last.widgets].map(widget => onCard(widget, card, CROOKED))
    return { floor: { low: strip, rise: band }, widgets: [...all, ...note.widgets], card }
  },
  drawBackground: (drawing, { card, floor }) => {
    const { pen, size, palette, look, zoom, colours } = drawing
    const isDark = look.tone === 'dark'
    const shirt = isDark ? palette.dark : palette.main
    pen.fillStyle = shirt
    pen.fillRect(0, 0, size.width, size.height)
    // The shirt moves less than the paper on it.
    drawFabric(drawing, mix(shirt, '#000000', isDark ? 0.5 : 0.16), stepOf(drawing).up * 0.4)
    if (card === undefined) {
      return NO_ROOM
    }
    pen.save()
    runAlong(drawing, card)
    drawOnCard(drawing, card, CROOKED, () => {
      const paper = new Path2D()
      paper.roundRect(0, 0, card.width, card.height, CORNER)
      pen.save()
      pen.shadowColor = 'rgb(0 0 0 / 0.35)'
      pen.shadowBlur = 46 * zoom
      pen.shadowOffsetY = 16 * zoom
      pen.fillStyle = isDark ? mix(palette.dark, WHITE, 0.1) : WHITE
      pen.fill(paper)
      pen.restore()
      pen.save()
      pen.clip(paper)
      pen.fillStyle = isDark ? palette.main : palette.dark
      pen.fillRect(0, 0, card.width, floor.rise)
      pen.restore()
      // Here the part for the finish line is torn off.
      pen.strokeStyle = colours.quiet
      pen.lineWidth = 4
      pen.setLineDash([4, 14])
      pen.lineCap = 'round'
      pen.beginPath()
      pen.moveTo(0, card.height - floor.low)
      pen.lineTo(card.width, card.height - floor.low)
      pen.stroke()
      pen.setLineDash([])
      for (const x of [INSET, card.width - INSET]) {
        for (const y of [INSET, card.height - INSET]) {
          drawPinHole(pen, x, y, shirt, x < card.width / 2 ? -1 : 1)
        }
      }
    })
    pen.restore()
    return NO_ROOM
  },
  // The number runs with me, and hangs still at the finish.
  enter: (drawing, part, { card }) => {
    if (part.name === 'note') {
      openOut(drawing.pen, part, slowDown(comeIn(drawing.moment, 'note')))
    } else if (card !== undefined) {
      runAlong(drawing, card)
    }
  }
}

// How high the chest is in this step, and to which side it rolls.
function stepOf({ moment }: Drawing): { up: number, turn: number } {
  const strength = 1 - appear(moment, 0.94, 1)
  const step = moment.second * STEPS_PER_SECOND * Math.PI
  return { up: Math.abs(Math.sin(step)) * JUMP * strength, turn: Math.sin(step) * ROLL * strength }
}

function runAlong(drawing: Drawing, card: Box) {
  const { pen, moment } = drawing
  const { up, turn } = stepOf(drawing)
  // First it swings on one pin only.
  const pinned = springTo(Math.min(1, moment.start / 0.6))
  pen.translate(0, -up)
  turnAround(pen, { x: card.x + INSET, y: card.y + INSET }, (1 - pinned) * 0.5)
  turnAround(pen, { x: card.x + card.width / 2, y: card.y }, turn)
}

// The small holes of a running shirt.
function drawFabric({ pen, size }: Drawing, colour: string, up: number) {
  const holes = new Path2D()
  for (let row = 0; row * 24 < size.height + JUMP; row++) {
    for (let x = row % 2 * 14; x < size.width; x += 28) {
      holes.rect(x, row * 24 - up, 7, 7)
    }
  }
  pen.fillStyle = colour
  pen.fill(holes)
}

function drawPinHole(pen: CanvasRenderingContext2D, x: number, y: number, behind: string, side: number) {
  pen.fillStyle = behind
  pen.beginPath()
  pen.arc(x, y, HOLE, 0, Math.PI * 2)
  pen.fill()
  pen.save()
  pen.translate(x, y)
  pen.rotate(side * 0.5)
  pen.strokeStyle = '#aab4b7'
  pen.lineWidth = 5
  pen.beginPath()
  pen.moveTo(-40, -5)
  pen.lineTo(34, -5)
  pen.arc(38, 1, 8, -Math.PI / 2, Math.PI / 2)
  pen.lineTo(-36, 9)
  pen.stroke()
  pen.fillStyle = '#d5dcde'
  pen.beginPath()
  pen.roundRect(-52, -10, 22, 24, 8)
  pen.fill()
  pen.restore()
}
