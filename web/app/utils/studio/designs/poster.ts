const NUMBER = 560
const BAND_EDGE = 40

// The number is the picture. It climbs up the whole side.
export const posterDesign: StudioDesign = {
  name: 'Big number',
  style: 'minimal',
  look: { colour: '#b7e028', tone: 'dark', effect: 'none' },
  drawings: ['athlete', 'route', 'none'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: true,
  size: null,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone, hasPhoto) => ({
    ...(hasPhoto ? darkColours(palette) : toneColours(palette, tone)),
    number: palette.onMain,
    unit: palette.onMain
  }),
  layOut: (drawing) => {
    const { size } = drawing
    const box = safeBox(drawing)
    const { amount } = wordWidgets(drawing, { widest: box.height, letters: { amount: NUMBER }, amount: 'turned' })
    const taken = amount === undefined ? 0 : amount.width + 2 * BAND_EDGE
    const left = Math.max(box.x, taken + size.side * 0.7)
    const column = { ...box, x: left, width: size.width - size.side * 0.7 - left }
    const words = wordWidgets(drawing, { widest: column.width, letters: { title: 70 }, figures: 'stack' })
    const row = stackUp(drawing, words, ['mark', 'date'], column, box.y + box.height)
    const text = stackUp(drawing, words, ['place', 'figures', 'title'], column, row.top - 52 * size.scale)
    const floor = { low: text.top - 60 * size.scale, rise: 0 }
    const note = stackDown(drawing, words, ['note'], column, box.y)
    const art = artWidget(drawing, { ...column, y: note.end, height: Math.max(80, floor.low - note.end) }, floor)
    const widgets = [...note.widgets, ...row.widgets, ...text.widgets]
    if (art !== undefined) {
      widgets.unshift(art)
    }
    if (amount !== undefined) {
      widgets.push(placed(amount, BAND_EDGE, box.y + box.height - amount.height))
    }
    return { floor, widgets, card: { x: 0, y: 0, width: taken, height: size.height } }
  },
  drawBackground: (drawing, { card, floor }) => {
    const { pen, size, palette, look, photo, choices, moment } = drawing
    const left = card === undefined ? 0 : card.width
    let room = NO_ROOM
    pen.fillStyle = look.tone === 'dark' ? palette.dark : palette.pale
    pen.fillRect(0, 0, size.width, size.height)
    if (photo !== null) {
      room = drawPhoto(pen, photo, { x: left, y: 0, width: size.width - left, height: size.height }, choices.photoX, choices.photoY)
      const start = Math.max(0, floor.low / size.height - 0.1)
      fillShade(drawing, '#0c1011', [[start, 0], [start + (1 - start) * 0.4, 0.72], [1, 0.88]])
    }
    // It fills up while the number counts.
    pen.fillStyle = mix(palette.main, readableOn(palette.main) === WHITE ? '#000000' : WHITE, 0.32)
    const empty = size.height * (1 - moment.share)
    pen.fillRect(0, 0, left, empty)
    pen.fillStyle = palette.main
    pen.fillRect(0, empty, left, size.height - empty)
    return room
  },
  // The number climbs up the side, the words follow from the right, and the athlete runs in.
  enter: ({ pen, size, moment, look }, part, { card }) => {
    const rest = 1 - slowDown(comeIn(moment, part.name))
    if (part.name === 'amount') {
      pen.translate(0, rest * (size.height - part.y))
    } else if (part.name !== 'art') {
      pen.translate(rest * (size.width - part.x), 0)
    } else if (look.drawing === 'athlete' && card !== undefined && rest > 0) {
      pen.beginPath()
      pen.rect(card.width, 0, size.width, size.height)
      pen.clip()
      pen.translate(-rest * (part.x + part.width), 0)
    }
  }
}
