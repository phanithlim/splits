// The route as a wall that I can look at from all sides. It is as high as my effort.
export const ribbonDesign: StudioDesign = {
  name: '3D',
  style: 'route',
  look: { colour: '#12a5a0', tone: 'dark', effect: 'none' },
  drawings: ['ribbon'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone) => toneColours(palette, tone),
  layOut: (drawing) => {
    const { size } = drawing
    const box = safeBox(drawing)
    const words = wordWidgets(drawing)
    const row = dateRow(drawing, words, box, box.y + box.height)
    const text = stackUp(drawing, words, ['place', 'figures', 'amount', 'title'], box, row.top)
    const note = stackDown(drawing, words, ['note'], box, box.y)
    const floor = { low: text.top - 30 * size.scale, rise: 0 }
    const free = { ...box, y: note.end, height: Math.max(120, floor.low - note.end) }
    return { floor, widgets: [ribbonWidget(drawing, free), ...note.widgets, ...row.widgets, ...text.widgets], card: free }
  },
  drawBackground: ({ pen, size, palette, look }, { card }) => {
    const isDark = look.tone === 'dark'
    pen.fillStyle = isDark ? palette.dark : palette.pale
    pen.fillRect(0, 0, size.width, size.height)
    if (card !== undefined) {
      const middle = middleOf(card)
      const light = pen.createRadialGradient(middle.x, middle.y, 0, middle.x, middle.y, size.width * 0.8)
      light.addColorStop(0, withAlpha(palette.main, isDark ? 0.36 : 0.26))
      light.addColorStop(1, withAlpha(palette.main, 0))
      pen.fillStyle = light
      pen.fillRect(0, 0, size.width, size.height)
    }
    return NO_ROOM
  },
  // The words open like doors.
  enter: ({ pen, moment }, part) => {
    const share = springTo(comeIn(moment, part.name))
    if (part.name !== 'art' && share !== 1) {
      pen.translate(part.x, 0)
      pen.scale(Math.max(0.001, share), 1)
      pen.translate(-part.x, 0)
    }
  }
}
