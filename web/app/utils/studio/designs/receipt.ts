const WIDTH = 800
const EDGE = 58
const TOOTH = 25
const BARS = 64
// The printer pushes the paper out line by line, and leaves at the end.
const LINES = 26
const PRINTED = 0.9
const PRINTER = { space: 18, height: 58, wider: 44 }

// The bill for my training: every kilometre, set or month, and the total.
export const receiptDesign: StudioDesign = {
  name: 'Receipt',
  style: 'thing',
  look: { colour: '#dd3f78', tone: 'light', effect: 'none' },
  drawings: ['rows', 'route', 'athlete', 'none'],
  line: 'plain',
  hasEffort: true,
  takesPhoto: false,
  size: null,
  isPrinted: true,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone) => ({ ...toneColours(palette, tone), flake: palette.onMain }),
  layOut: (scene) => {
    // All is on the paper already when it comes out.
    const drawing = whenDone(scene)
    const { size, card, look, choices } = drawing
    const s = size.scale
    const safe = safeBox(drawing)
    const paper = { ...safe, x: (size.width - WIDTH) / 2, width: WIDTH }
    const box = { x: paper.x + EDGE, y: paper.y + EDGE * 0.9, width: WIDTH - 2 * EDGE, height: paper.height - EDGE * 1.8 }
    const words = wordWidgets(drawing, {
      widest: box.width,
      letters: { mark: 76, title: 46, date: 32, note: 40, amount: 170, figures: 36, place: 36 },
      fonts: { title: 'printed', date: 'printed', note: 'printed', figures: 'printed', place: 'printed' },
      figures: 'list'
    })
    const top = stackDown(drawing, words, ['mark', 'title', 'date', 'place'], box, 0, 'middle')
    const hasBars = !choices.hidden.includes('effort')
    const bars = hasBars ? 76 * s : 0
    const end = stackUp(drawing, words, ['note', 'figures', 'amount'], box, 0, 'middle')
    const last = -end.top + (hasBars ? bars + 40 * s : 0)
    const gap = 50 * s
    const free = Math.max(120, box.height - top.end - last - 2 * gap)
    // The paper is only as long as it must be.
    const wanted = { rows: card.parts.length * 58 * s, none: 0 }[look.drawing as 'rows' | 'none']
    const artHeight = Math.min(free, wanted === undefined ? 520 * s : wanted)
    const height = top.end + last + 2 * gap + artHeight
    const start = box.y + (box.height - height) / 2
    const artBox = { ...box, y: start + top.end + gap * 0.5, height: artHeight }
    const widgets: PlacedWidget[] = top.widgets.map(widget => ({ ...widget, y: widget.y + start }))
    const art = artWidget(drawing, artBox, { low: artBox.y + artHeight, rise: 0 })
    if (art !== undefined) {
      widgets.unshift(art)
    }
    const bottom = start + height
    const shift = bottom - (hasBars ? bars + 40 * s : 0)
    widgets.push(...end.widgets.map(widget => ({ ...widget, y: widget.y + shift })))
    if (hasBars) {
      widgets.push(placed(barcode(drawing, box.width, bars), box.x, bottom - bars))
    }
    return {
      widgets,
      floor: { low: artBox.y + artHeight + gap * 0.5, rise: artHeight + gap },
      card: { ...paper, y: start - EDGE * 0.9, height: height + EDGE * 1.8 }
    }
  },
  drawBackground: (drawing, { card, floor }) => {
    const { pen, size, palette, look, colours, zoom } = drawing
    const isDark = look.tone === 'dark'
    pen.fillStyle = isDark ? palette.dark : palette.main
    pen.fillRect(0, 0, size.width, size.height)
    if (card === undefined) {
      return NO_ROOM
    }
    pen.save()
    pushOut(drawing, card)
    pen.save()
    pen.shadowColor = 'rgb(0 0 0 / 0.3)'
    pen.shadowBlur = 50 * zoom
    pen.shadowOffsetY = 18 * zoom
    pen.fillStyle = isDark ? mix(palette.dark, WHITE, 0.09) : '#fffefb'
    pen.fill(tornPaper(card))
    pen.restore()
    pen.save()
    pen.strokeStyle = colours.quiet
    pen.lineWidth = 3
    pen.setLineDash([14, 10])
    for (const y of [floor.low - floor.rise, floor.low]) {
      pen.beginPath()
      pen.moveTo(card.x + EDGE, y)
      pen.lineTo(card.x + card.width - EDGE, y)
      pen.stroke()
    }
    pen.restore()
    pen.restore()
    drawPrinter(drawing, card)
    return NO_ROOM
  },
  enter: (drawing, _, { card }) => {
    if (card !== undefined) {
      pushOut(drawing, card)
    }
  }
}

// Where the paper comes out of the printer. The printer drives away when all is printed.
function printerTop({ size, moment }: Drawing, card: Box): number {
  const top = card.y + card.height + PRINTER.space
  const gone = appear(moment, PRINTED, 1)
  return top + gone ** 2 * (size.height - top)
}

function pushOut(drawing: Drawing, card: Box) {
  const { pen, size, moment } = drawing
  if (moment.share === 1) {
    return
  }
  const line = appear(moment, 0, PRINTED) * LINES
  // Each line comes at once, and then the printer waits a little.
  const printed = (Math.floor(line) + Math.min(1, line % 1 * 2.5)) / LINES
  pen.beginPath()
  pen.rect(0, 0, size.width, printerTop(drawing, card))
  pen.clip()
  pen.translate(0, (1 - printed) * (card.height + TOOTH + PRINTER.space))
}

function drawPrinter(drawing: Drawing, card: Box) {
  const { pen, moment, palette, look, zoom } = drawing
  if (moment.share === 1) {
    return
  }
  const box = { x: card.x - PRINTER.wider, y: printerTop(drawing, card), width: card.width + 2 * PRINTER.wider }
  pen.save()
  pen.shadowColor = 'rgb(0 0 0 / 0.35)'
  pen.shadowBlur = 40 * zoom
  pen.fillStyle = look.tone === 'dark' ? palette.main : palette.dark
  pen.beginPath()
  pen.roundRect(box.x, box.y, box.width, PRINTER.height, 18)
  pen.fill()
  pen.restore()
  // Its lamp blinks with every line.
  pen.fillStyle = appear(moment, 0, PRINTED) * LINES % 1 < 0.4 ? LAMP : withAlpha(LAMP, 0.3)
  pen.beginPath()
  pen.arc(box.x + box.width - 44, box.y + PRINTER.height / 2, 8, 0, Math.PI * 2)
  pen.fill()
}

function tornPaper({ x, y, width, height }: Box): Path2D {
  const path = new Path2D()
  const teeth = Math.round(width / TOOTH)
  const step = width / teeth
  path.moveTo(x, y)
  for (let tooth = 0; tooth < teeth; tooth++) {
    path.lineTo(x + (tooth + 0.5) * step, y - step * 0.6)
    path.lineTo(x + (tooth + 1) * step, y)
  }
  for (let tooth = teeth; tooth > 0; tooth--) {
    path.lineTo(x + tooth * step, y + height)
    path.lineTo(x + (tooth - 0.5) * step, y + height + step * 0.6)
  }
  path.lineTo(x, y + height)
  path.closePath()
  return path
}

// More effort gives a thicker bar.
function barcode({ card, pen, colours }: Drawing, width: number, height: number): Widget {
  const step = width / BARS
  return {
    name: 'effort',
    width,
    height,
    draw: (x, y) => {
      const bars = new Path2D()
      for (let bar = 0; bar < BARS; bar++) {
        const thick = 0.16 + highAt(card.effort, (bar + 0.5) / BARS) * 0.5 + chance(bar + 4) * 0.2
        bars.rect(x + bar * step, y, step * thick, height)
      }
      pen.fillStyle = colours.text
      pen.fill(bars)
    }
  }
}
