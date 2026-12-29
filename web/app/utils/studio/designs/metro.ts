const SIGN = 118

// The plan of an underground, with my run as a line and its kilometres as stations.
export const metroDesign: StudioDesign = {
  name: 'Metro',
  style: 'route',
  look: { colour: '#d2451e', tone: 'light', effect: 'none' },
  drawings: ['metro'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: 0.9,
  colours: (palette, tone) => toneColours(palette, tone),
  layOut: (drawing) => {
    const { size } = drawing
    const s = size.scale
    const box = safeBox(drawing)
    const words = wordWidgets(drawing, { letters: { amount: 190, figures: 60 } })
    const corner = words.mark === undefined ? 0 : words.mark.width + 30 * s
    const beside = { ...box, x: box.x + (SIGN + 34) * s, width: box.width - (SIGN + 34) * s - corner }
    const { title, date } = wordWidgets(drawing, { widest: beside.width, letters: { title: 72 } })
    const head = stackDown(drawing, { title, date }, ['title', 'date'], beside, box.y + 14 * s)
    const note = stackDown(drawing, words, ['note'], box, Math.max(head.end, box.y + (SIGN + 34) * s))
    const mark = stackDown(drawing, words, ['mark'], box, box.y + 24 * s, 'right')
    const foot = stackUp(drawing, words, ['figures'], box, box.y + box.height)
    const rail = foot.top - (foot.widgets.length === 0 ? 0 : 62 * s)
    const text = stackUp(drawing, words, ['place', 'amount'], box, rail - (foot.widgets.length === 0 ? 0 : 58 * s))
    const top = Math.max(note.end, box.y + (SIGN + 60) * s)
    const edge = 46 * s
    const free = { x: box.x + edge, y: top + edge, width: box.width - 2 * edge, height: Math.max(160, text.top - 60 * s - top - 2 * edge) }
    const widgets = [metroWidget(drawing, free), ...head.widgets, ...note.widgets, ...mark.widgets, ...foot.widgets, ...text.widgets]
    return { floor: { low: foot.widgets.length === 0 ? 0 : rail, rise: 0 }, widgets, card: free }
  },
  drawBackground: (drawing, { card, floor }) => {
    const { pen, size, palette, look } = drawing
    const isDark = look.tone === 'dark'
    const paper = isDark ? palette.dark : '#fbfbf9'
    pen.fillStyle = paper
    pen.fillRect(0, 0, size.width, size.height)
    if (card !== undefined) {
      drawZones(drawing, card, isDark ? palette.bright : palette.main, paper)
    }
    drawSign(drawing)
    if (floor.low > 0) {
      drawRail(drawing, floor.low)
    }
    return NO_ROOM
  },
  // The words arrive like a train, and stop softly.
  enter: ({ pen, size, moment }, part) => {
    if (part.name !== 'art') {
      const share = slowDown(comeIn(moment, part.name))
      pen.translate((share - 1) * size.width, 0)
    }
  }
}

// The zones of the ticket, as wide fields with eight sides.
function drawZones({ pen }: Drawing, box: Box, colour: string, paper: string) {
  const middle = middleOf(box)
  for (const [large, strength] of [[0.86, 0.045], [0.52, 0.09]] as const) {
    pen.fillStyle = mix(paper, colour, strength)
    pen.beginPath()
    for (let side = 0; side < 8; side++) {
      const angle = (side + 0.5) / 8 * Math.PI * 2
      pen.lineTo(middle.x + Math.cos(angle) * box.width * large, middle.y + Math.sin(angle) * Math.max(box.height, box.width) * large)
    }
    pen.fill()
  }
}

// The round sign of the line, with the runner on it.
function drawSign(drawing: Drawing) {
  const { pen, size, card, palette, look, moment } = drawing
  const box = safeBox(drawing)
  const r = SIGN / 2 * size.scale
  const middle = { x: box.x + r, y: box.y + r }
  const colour = look.tone === 'dark' ? palette.bright : palette.main
  pen.save()
  turnAround(pen, middle, 0, Math.max(0.001, springTo(Math.min(1, moment.start * 2.5))))
  pen.fillStyle = colour
  pen.beginPath()
  pen.arc(middle.x, middle.y, r, 0, Math.PI * 2)
  pen.fill()
  drawAthlete(drawing, card.sport, middle.x - r * 0.66, middle.y + r * 0.64, r * 1.32, 0, readableOn(colour))
  pen.restore()
}

// The plan inside the train: each figure is a stop.
function drawRail({ pen, size, palette, look, moment, card, choices }: Drawing, y: number) {
  const s = size.scale
  const colour = look.tone === 'dark' ? palette.bright : palette.main
  const wide = size.width - 2 * size.side
  const stops = smallFigures(card, chosenAmount(card, choices).name).filter(figure => choices.figures.includes(figure.name)).length
  pen.save()
  pen.strokeStyle = colour
  pen.lineCap = 'round'
  pen.lineWidth = 14 * s
  pen.beginPath()
  pen.moveTo(size.side + 14 * s, y)
  pen.lineTo(size.side + 14 * s + (size.width - size.side) * slowDown(moment.start), y)
  pen.stroke()
  for (let stop = 0; stop < stops; stop++) {
    const share = appear(moment, 0.3 + stop * 0.18, 0.4 + stop * 0.18)
    pen.fillStyle = WHITE
    pen.strokeStyle = look.tone === 'dark' ? '#0b0e0f' : INK
    pen.lineWidth = 6 * s
    if (share > 0) {
      pen.beginPath()
      pen.arc(size.side + 14 * s + stop * wide / MOST_FIGURES, y, 13 * s * springTo(share), 0, Math.PI * 2)
      pen.fill()
      pen.stroke()
    }
  }
  pen.restore()
}
