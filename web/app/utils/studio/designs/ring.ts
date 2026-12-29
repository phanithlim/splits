// My effort goes once around the number, like the hand of a watch.
export const ringDesign: StudioDesign = {
  name: 'Ring',
  style: 'graph',
  look: { colour: '#f5a623', tone: 'dark', effect: 'none' },
  drawings: ['ring'],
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
    const words = wordWidgets(drawing, { figures: 'row' })
    const top = stackDown(drawing, words, ['note', 'title'], box, box.y, 'middle')
    const last = stackUp(drawing, words, ['mark', 'date'], box, box.y + box.height, 'middle')
    const text = stackUp(drawing, words, ['place', 'figures'], box, last.top - 48 * size.scale, 'middle')
    const free = { x: size.side / 2, y: top.end + 10, width: size.width - size.side, height: Math.max(200, text.top - 50 * size.scale - top.end - 10) }
    const widgets = [...top.widgets, ...last.widgets, ...text.widgets]
    const { amount } = wordWidgets(drawing, { widest: insideRing(free), amount: 'above' })
    if (amount !== undefined) {
      widgets.push(inMiddle(free, amount))
    }
    const floor = { low: free.y + free.height, rise: 0 }
    const art = artWidget(drawing, free, floor)
    return { floor, widgets: art === undefined ? widgets : [art, ...widgets], card: free }
  },
  drawBackground: ({ pen, size, palette, look }, { card }) => {
    const isDark = look.tone === 'dark'
    pen.fillStyle = isDark ? palette.dark : palette.pale
    pen.fillRect(0, 0, size.width, size.height)
    if (card !== undefined) {
      const middle = { x: card.x + card.width / 2, y: card.y + card.height / 2 }
      const light = pen.createRadialGradient(middle.x, middle.y, 0, middle.x, middle.y, size.width * 0.95)
      light.addColorStop(0, withAlpha(palette.main, isDark ? 0.34 : 0.3))
      light.addColorStop(1, withAlpha(palette.main, 0))
      pen.fillStyle = light
      pen.fillRect(0, 0, size.width, size.height)
    }
    return NO_ROOM
  },
  // The number jumps out of the middle, and the words open to both sides.
  enter: ({ pen, moment }, part) => {
    const share = comeIn(moment, part.name)
    if (part.name === 'amount') {
      turnAround(pen, middleOf(part), 0, springTo(share))
    } else if (part.name !== 'art') {
      openOut(pen, part, slowDown(share))
    }
  }
}
