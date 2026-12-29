// Each kilometre, exercise, day or month grows from the edge of the picture.
export const columnsDesign: StudioDesign = {
  name: 'Columns',
  style: 'graph',
  look: { colour: '#6f4bd1', tone: 'light', effect: 'none' },
  drawings: ['columns', 'none'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone) => {
    const colours = toneColours(palette, tone)
    // The columns must not disappear when I choose black or white.
    const isLost = isNear(palette.main, tone === 'dark' ? palette.dark : palette.pale)
    return { ...colours, art: isLost ? colours.art : palette.main }
  },
  layOut: (drawing) => {
    const { size, look } = drawing
    const box = safeBox(drawing)
    const words = wordWidgets(drawing, { letters: { title: 70 } })
    const row = [words.date, words.mark].filter(widget => widget !== undefined)
    const high = Math.max(0, ...row.map(widget => widget.height))
    const first = dateRow(drawing, words, box, box.y + high)
    const text = stackDown(drawing, words, ['title', 'amount', 'figures', 'place', 'note'], box, box.y + high + (high === 0 ? 0 : 54 * size.scale))
    const widgets = [...first.widgets, ...text.widgets]
    const top = text.end + 24 * size.scale
    const floor = { low: size.height, rise: 0 }
    if (look.drawing === 'columns') {
      widgets.unshift(columnsWidget(drawing, { x: 0, y: top, width: size.width, height: size.height - top }, size.bottom * 0.8))
    }
    return { floor, widgets }
  },
  drawBackground: ({ pen, size, palette, look }) => {
    pen.fillStyle = look.tone === 'dark' ? palette.dark : palette.pale
    pen.fillRect(0, 0, size.width, size.height)
    return NO_ROOM
  },
  // The words fall down and jump twice.
  enter: ({ pen, moment }, part) => {
    if (part.name !== 'art') {
      pen.translate(0, -(1 - bounceTo(comeIn(moment, part.name))) * (part.y + part.height + 40))
    }
  }
}
