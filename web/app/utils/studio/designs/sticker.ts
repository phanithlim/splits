// Only the drawing and the words, to put on a photo in another app.
export const stickerDesign: StudioDesign = {
  name: 'Sticker',
  style: 'minimal',
  look: { colour: '#d2451e', tone: 'dark', effect: 'none' },
  drawings: ['route', 'days', 'athlete', 'medals', 'sports', 'none'],
  line: 'plain',
  hasEffort: true,
  takesPhoto: false,
  size: { name: 'Sticker', use: '', width: 1080, height: 1080, top: 40, bottom: 40, side: 84, scale: 0.86 },
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone) => {
    const colours = toneColours(palette, tone)
    const line = tone === 'dark' ? WHITE : INK
    // Grey words would be lost on a photo.
    const quiet = withAlpha(line, 0.88)
    return { ...colours, art: line, unit: line, accent: line, quiet, artQuiet: quiet }
  },
  layOut: (drawing) => {
    const { size, choices } = drawing
    const box = safeBox(drawing)
    const words = wordWidgets(drawing)
    const row = dateRow(drawing, words, box, box.y + box.height)
    const text = stackUp(drawing, words, ['place', 'figures', 'amount', 'title'], box, row.top)
    const floor = { low: text.top - 48 * size.scale, rise: size.height * 0.11 }
    const widgets = [...artAbove(drawing, words, aboveLine(floor), 'left'), ...row.widgets, ...text.widgets]
    if (!choices.hidden.includes('effort')) {
      widgets.unshift(placed(effortWidget(drawing, box.width, floor.rise), box.x, floor.low - floor.rise))
    }
    return { floor, widgets }
  },
  drawBackground: ({ pen, look, zoom }) => {
    // White words stay readable on a bright photo, and dark ones on a dark photo.
    pen.shadowColor = look.tone === 'dark' ? 'rgb(0 0 0 / 0.45)' : 'rgb(255 255 255 / 0.7)'
    pen.shadowBlur = 22 * zoom
    return NO_ROOM
  },
  // Each part is pressed on.
  enter: ({ pen, moment }, part) => {
    const share = comeIn(moment, part.name)
    if (part.name !== 'art' && part.name !== 'effort') {
      pen.globalAlpha *= Math.min(1, share * 3)
      turnAround(pen, middleOf(part), (1 - share) * 0.12, 1.5 - 0.5 * springTo(share))
    }
  }
}
