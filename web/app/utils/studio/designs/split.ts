// One field above and one below. My own effort is the border between them.
export const splitDesign: StudioDesign = {
  name: 'Split',
  style: 'minimal',
  look: { colour: '#d2451e', tone: 'dark', effect: 'none' },
  drawings: ['route', 'days', 'athlete', 'sports', 'medals', 'none'],
  line: 'plain',
  hasEffort: true,
  takesPhoto: true,
  size: null,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone, hasPhoto) => {
    const words = toneColours(palette, tone)
    if (!hasPhoto) {
      return { ...words, ...artOnMain(palette) }
    }
    const { route, kinds, sparks } = darkColours(palette)
    return { ...words, note: WHITE, artText: WHITE, artQuiet: WHITE, art: WHITE, flake: WHITE, route, kinds, sparks }
  },
  layOut: drawing => wordsBelow(drawing, 0.11),
  drawBackground: (drawing, { floor }) => {
    const { pen, size, palette, photo, choices } = drawing
    let room = NO_ROOM
    pen.fillStyle = palette.main
    pen.fillRect(0, 0, size.width, size.height)
    if (photo !== null) {
      room = drawPhoto(pen, photo, { x: 0, y: 0, width: size.width, height: floor.low }, choices.photoX, choices.photoY)
    }
    drawLowerField(drawing, floor)
    return room
  },
  // The words rise out of the border, like the field under them.
  enter: ({ pen, moment }, part) => {
    if (part.name !== 'art') {
      riseUp(pen, part, slowDown(comeIn(moment, part.name)))
    }
  }
}

// In the video it rises from the left to the right.
function drawLowerField(drawing: Drawing, { low, rise }: PictureFloor) {
  const { pen, size, look, moment, palette, photo } = drawing
  const effort = floorEffort(drawing)
  const border = effort.map((point, index) => {
    const grown = Math.min(1, Math.max(0, moment.share * 1.25 - point.at) / 0.25)
    // The first and the last one reach the edge of the picture.
    const isLast = index === effort.length - 1
    const x = index === 0 ? 0 : point.at * size.width
    return { x: isLast ? size.width : x, y: low - point.high * rise * grown }
  })
  const field = new Path2D()
  field.moveTo(0, size.height)
  border.forEach(spot => field.lineTo(spot.x, spot.y))
  field.lineTo(size.width, size.height)
  field.closePath()
  const paper = look.tone === 'dark' ? INK : PAPER
  const isLost = photo === null && isNear(palette.main, paper)
  pen.fillStyle = isLost ? mix(paper, readableOn(paper), 0.14) : paper
  pen.fill(field)
  if (lampPlace(drawing) === 'effort') {
    drawLamps(drawing, border)
  }
}
