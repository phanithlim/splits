// A lamp that is off, and how often a tube tries to start.
const OFF = 0.08
const TRIES_PER_SECOND = 18

// A sign on a wall, with everything in the middle.
export const neonDesign: StudioDesign = {
  name: 'Neon',
  style: 'thing',
  look: { colour: '#dd3f78', tone: 'dark', effect: 'none' },
  drawings: ['route', 'medals', 'athlete', 'days', 'sports', 'none'],
  line: 'tube',
  hasEffort: true,
  takesPhoto: true,
  size: null,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone, hasPhoto) => hasPhoto ? darkColours(palette) : toneColours(palette, tone),
  layOut: (drawing) => {
    const { size, choices } = drawing
    const box = safeBox(drawing)
    const words = wordWidgets(drawing, { figures: 'row' })
    const last = stackUp(drawing, words, ['mark', 'date'], box, box.y + box.height, 'middle')
    const text = stackUp(drawing, words, ['place', 'figures', 'amount', 'title'], box, last.top - 52 * size.scale, 'middle')
    const floor = { low: text.top - 60 * size.scale, rise: size.height * 0.06 }
    const widgets = [...artAbove(drawing, words, aboveLine(floor), 'middle'), ...last.widgets, ...text.widgets]
    if (!choices.hidden.includes('effort')) {
      widgets.unshift(placed(effortWidget(drawing, box.width, floor.rise), box.x, floor.low - floor.rise))
    }
    return { floor, widgets }
  },
  drawBackground: (drawing) => {
    const { pen, size, palette, look, photo, choices, moment } = drawing
    const isDark = look.tone === 'dark'
    pen.fillStyle = isDark ? palette.dark : palette.pale
    pen.fillRect(0, 0, size.width, size.height)
    if (photo !== null) {
      const room = drawPhoto(pen, photo, { x: 0, y: 0, width: size.width, height: size.height }, choices.photoX, choices.photoY)
      fillShade(drawing, palette.dark, [[0, 0.45], [0.5, 0.62], [1, 0.94]])
      return room
    }
    // The light of the tube on the wall behind it.
    const high = size.height * 0.34
    const light = pen.createRadialGradient(size.width / 2, high, 0, size.width / 2, high, size.height * 0.62)
    light.addColorStop(0, withAlpha(isDark ? palette.bright : palette.main, 0.24))
    light.addColorStop(1, withAlpha(isDark ? palette.bright : palette.main, 0))
    pen.save()
    pen.globalAlpha = tubeLight(moment, 'title')
    pen.fillStyle = light
    pen.fillRect(0, 0, size.width, size.height)
    pen.restore()
    return NO_ROOM
  },
  enter: ({ pen, moment }, part) => {
    pen.globalAlpha *= tubeLight(moment, part.name)
  }
}

// An old tube blinks before it stays on.
function tubeLight(moment: StudioMoment, name: WidgetName): number {
  const share = comeIn(moment, name)
  if (share === 0 || share === 1) {
    return share === 0 ? OFF : 1
  }
  const isOn = chance(Math.floor(moment.second * TRIES_PER_SECOND) * 7 + name.length * 31) < share
  return isOn ? 0.55 + 0.45 * share : OFF
}
