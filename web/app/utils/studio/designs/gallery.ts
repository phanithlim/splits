const PAD = 46
const WOOD = 30
const MAT = 0.075
const LIGHT_ON = 0.3

// My routes hang in a museum, with a lamp above and a sign below.
export const galleryDesign: StudioDesign = {
  name: 'Gallery',
  style: 'route',
  look: { colour: '#1e8a55', tone: 'dark', effect: 'none' },
  drawings: ['route', 'athlete', 'days', 'medals', 'sports', 'number'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: 1.1,
  colours: (palette, tone) => ({
    ...lightColours(palette),
    route: palette.deep,
    art: palette.deep,
    note: tone === 'dark' ? WHITE : INK
  }),
  layOut: (drawing) => {
    const { size } = drawing
    const s = size.scale
    const box = safeBox(drawing)
    const inner = { ...box, x: box.x + PAD, width: box.width - 2 * PAD }
    const words = wordWidgets(drawing, { widest: inner.width, letters: { title: 54, amount: 176, figures: 56, date: 32, mark: 42 } })
    const row = dateRow(drawing, words, inner, box.y + box.height - PAD * 0.9)
    const text = stackUp(drawing, words, ['place', 'figures', 'amount', 'title'], inner, row.top + 8 * s)
    const sign = { x: box.x, y: text.top - PAD, width: box.width, height: box.y + box.height - text.top + PAD }
    const note = stackDown(drawing, words, ['note'], box, box.y, 'middle')
    const top = note.widgets.length === 0 ? box.y : note.end
    const high = Math.max(160, sign.y - 74 * s - top)
    const wide = Math.min(box.width, high * 1.25)
    const frame = { x: box.x + (box.width - wide) / 2, y: top, width: wide, height: Math.min(high, wide * 1.3) }
    frame.y += (high - frame.height) / 2
    const edge = WOOD + frame.width * MAT
    const field = { x: frame.x + edge, y: frame.y + edge, width: frame.width - 2 * edge, height: frame.height - 2 * edge }
    const art = artWidget(drawing, field, { low: field.y + field.height, rise: 0 })
    const widgets = [...note.widgets, ...row.widgets, ...text.widgets]
    if (art !== undefined) {
      widgets.unshift(art)
    }
    return { floor: { low: sign.y, rise: 0 }, widgets, card: frame }
  },
  drawBackground: (drawing, { card, floor }) => {
    const { pen, size, moment } = drawing
    if (card !== undefined) {
      const box = safeBox(drawing)
      drawWall(drawing, card)
      pen.save()
      hang(drawing, card)
      drawFrame(drawing, card)
      pen.restore()
      pen.save()
      const share = slowDown(comeIn(moment, 'title'))
      pen.globalAlpha *= share
      drawPlate(drawing, { x: box.x, y: floor.low, width: box.width, height: size.height - size.bottom - floor.low })
      pen.restore()
    }
    return NO_ROOM
  },
  // The picture still swings on its nail when the light goes on.
  enter: (drawing, part, { card }) => {
    const { pen, moment } = drawing
    if (part.name === 'art' && card !== undefined) {
      hang(drawing, card)
    } else {
      pen.globalAlpha *= slowDown(comeIn(moment, part.name))
    }
  }
}

function hang({ pen, moment }: Drawing, card: Box) {
  const share = moment.start
  const swing = Math.sin(share * Math.PI * 5) * (1 - share) ** 2 * 0.09
  turnAround(pen, { x: card.x + card.width / 2, y: card.y - 60 }, swing)
}

// It flickers before it stays on.
function lightOf({ moment }: Drawing): number {
  const share = Math.min(1, moment.start / LIGHT_ON)
  return share === 1 ? 1 : share * (Math.sin(moment.second * 46) > -0.2 ? 1 : 0.25)
}

function drawWall(drawing: Drawing, card: Box) {
  const { pen, size, palette, look } = drawing
  const isDark = look.tone === 'dark'
  const light = lightOf(drawing)
  pen.fillStyle = isDark ? mix(palette.main, '#050708', 0.72) : mix(palette.main, '#ffffff', 0.66)
  pen.fillRect(0, 0, size.width, size.height)
  const middle = card.x + card.width / 2
  // A soft pool of light on the wall, with its lamp at the top.
  const pool = pen.createRadialGradient(middle, card.y + card.height * 0.2, 0, middle, card.y + card.height * 0.35, size.width * 0.95)
  pool.addColorStop(0, withAlpha(isDark ? mix(palette.main, WHITE, 0.45) : WHITE, 0.72 * light))
  pool.addColorStop(1, withAlpha(isDark ? palette.main : WHITE, 0))
  pen.fillStyle = pool
  pen.fillRect(0, 0, size.width, size.height)
  const lamp = Math.max(24, card.y - 92 * size.scale)
  const cone = pen.createLinearGradient(0, lamp, 0, card.y + card.height)
  cone.addColorStop(0, withAlpha('#fff6df', 0.42 * light))
  cone.addColorStop(1, withAlpha('#fff6df', 0))
  pen.fillStyle = cone
  pen.beginPath()
  pen.moveTo(middle - 40, lamp)
  pen.lineTo(middle + 40, lamp)
  pen.lineTo(middle + card.width * 0.72, card.y + card.height)
  pen.lineTo(middle - card.width * 0.72, card.y + card.height)
  pen.fill()
  pen.fillStyle = isDark ? '#0b0e0f' : INK
  pen.fillRect(middle - 4, 0, 8, lamp - 34)
  pen.beginPath()
  pen.moveTo(middle - 22, lamp - 40)
  pen.lineTo(middle + 22, lamp - 40)
  pen.lineTo(middle + 52, lamp)
  pen.lineTo(middle - 52, lamp)
  pen.fill()
  pen.fillStyle = withAlpha('#fff1c9', light)
  pen.fillRect(middle - 46, lamp - 3, 92, 8)
}

function drawFrame({ pen, zoom }: Drawing, { x, y, width, height }: Box) {
  pen.save()
  pen.shadowColor = 'rgb(0 0 0 / 0.45)'
  pen.shadowBlur = 60 * zoom
  pen.shadowOffsetY = 34 * zoom
  pen.fillStyle = '#1c1512'
  pen.fillRect(x, y, width, height)
  pen.restore()
  // Four pieces of wood. The lamp is above, so the lower one is the brightest.
  const sides: { points: [number, number][], colour: string }[] = [
    { points: [[x, y], [x + width, y], [x + width - WOOD, y + WOOD], [x + WOOD, y + WOOD]], colour: '#3a2a22' },
    { points: [[x, y], [x + WOOD, y + WOOD], [x + WOOD, y + height - WOOD], [x, y + height]], colour: '#2c1f19' },
    { points: [[x + width, y], [x + width, y + height], [x + width - WOOD, y + height - WOOD], [x + width - WOOD, y + WOOD]], colour: '#2c1f19' },
    { points: [[x, y + height], [x + WOOD, y + height - WOOD], [x + width - WOOD, y + height - WOOD], [x + width, y + height]], colour: '#54402f' }
  ]
  for (const { points, colour } of sides) {
    pen.fillStyle = colour
    pen.beginPath()
    points.forEach(([left, top]) => pen.lineTo(left, top))
    pen.fill()
  }
  pen.fillStyle = '#fffdf8'
  pen.fillRect(x + WOOD, y + WOOD, width - 2 * WOOD, height - 2 * WOOD)
  const shade = pen.createLinearGradient(0, y + WOOD, 0, y + WOOD + 26)
  shade.addColorStop(0, 'rgb(0 0 0 / 0.2)')
  shade.addColorStop(1, 'rgb(0 0 0 / 0)')
  pen.fillStyle = shade
  pen.fillRect(x + WOOD, y + WOOD, width - 2 * WOOD, 26)
}

function drawPlate({ pen, zoom }: Drawing, { x, y, width, height }: Box) {
  pen.save()
  pen.shadowColor = 'rgb(0 0 0 / 0.28)'
  pen.shadowBlur = 24 * zoom
  pen.shadowOffsetY = 10 * zoom
  pen.fillStyle = '#fbfaf6'
  pen.beginPath()
  pen.roundRect(x, y, width, height, 10)
  pen.fill()
  pen.restore()
}
