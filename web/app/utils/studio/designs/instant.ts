const CROOKED = 0.03
const FRAME = 46
// The parts of the start: the flash, the paper that comes out, and the picture that gets its colours.
const FLASH = 0.12
const OUT = 0.42
const EMPTY_FILM = '#c9c8bd'

// A photo from an instant camera, with my words on its edge.
export const instantDesign: StudioDesign = {
  name: 'Instant photo',
  style: 'thing',
  look: { colour: '#1e8a55', tone: 'light', effect: 'none' },
  drawings: ['route', 'sports', 'athlete', 'medals', 'days', 'none'],
  line: 'plain',
  hasEffort: false,
  takesPhoto: true,
  size: null,
  isPrinted: true,
  greeting: noGreeting,
  wayStarts: USUAL_START,
  colours: (palette, tone, hasPhoto) => ({
    ...toneColours(palette, tone),
    ...(hasPhoto ? { art: WHITE, route: palette.bright, artText: WHITE, artQuiet: WHITE } : artOnMain(palette)),
    note: tone === 'dark' ? WHITE : palette.deep
  }),
  layOut: (scene) => {
    const { size } = scene
    // Nobody counts with a pen, so the words on the paper are finished.
    const drawing = whenDone(scene)
    const s = size.scale
    const safe = safeBox(drawing)
    const card = { ...safe, x: safe.x - 10, width: safe.width + 20 }
    const inner = { ...card, x: card.x + FRAME, width: card.width - 2 * FRAME }
    const around = wordWidgets(drawing, { figures: 'row' })
    const last = stackUp(drawing, around, ['mark', 'place', 'figures'], safe, safe.y + safe.height, 'middle')
    const note = stackDown(drawing, wordWidgets(drawing, { fonts: { note: 'written' }, letters: { note: 74 } }), ['note'], safe, safe.y, 'middle')
    const { amount } = wordWidgets(drawing, { widest: inner.width * 0.55, letters: { amount: 176 }, fonts: { amount: 'written' } })
    const taken = amount === undefined ? 0 : amount.width + 40 * s
    const words = wordWidgets(drawing, { widest: inner.width - taken, letters: { title: 84, date: 46 }, fonts: { title: 'written', date: 'written' } })

    const caption = 216 * s
    const free = last.top - 70 * s - note.end
    const picture = { ...inner, height: Math.min(inner.width * 1.1, free - caption - FRAME) }
    card.height = picture.height + FRAME + caption
    card.y = note.end + (free - card.height) / 2
    picture.y = card.y + FRAME

    const middle = picture.y + picture.height + caption / 2
    const text = stackDown(drawing, words, ['title', 'date'], inner, 0)
    const lines = text.widgets[text.widgets.length - 1]
    const high = lines === undefined ? 0 : lines.y + lines.height
    const widgets = text.widgets.map(widget => ({ ...widget, y: middle - high / 2 + widget.y }))
    if (amount !== undefined) {
      widgets.push(placed(amount, inner.x + inner.width - amount.width, middle - amount.height / 2))
    }
    const space = 60 * s
    const box = { x: picture.x + space, y: picture.y + space, width: picture.width - 2 * space, height: picture.height - 2 * space }
    const art = artWidget(scene, box, { low: picture.y + picture.height - space * 0.7, rise: 0 })
    if (art !== undefined) {
      widgets.unshift(art)
    }
    const crooked = widgets.map(widget => onCard(widget, card, CROOKED))
    return { floor: { low: picture.height, rise: 0 }, widgets: [...crooked, ...note.widgets, ...last.widgets], card }
  },
  drawBackground: (drawing, { card, floor }) => {
    const { pen, size, palette, look, zoom, photo, choices, moment } = drawing
    const isDark = look.tone === 'dark'
    let room = NO_ROOM
    pen.fillStyle = isDark ? palette.dark : mix(palette.pale, palette.main, 0.14)
    pen.fillRect(0, 0, size.width, size.height)
    if (card === undefined) {
      return room
    }
    pen.save()
    slideOut(drawing, card)
    drawOnCard(drawing, card, CROOKED, () => {
      const picture = { x: FRAME, y: FRAME, width: card.width - 2 * FRAME, height: floor.low }
      pen.save()
      pen.shadowColor = 'rgb(0 0 0 / 0.32)'
      pen.shadowBlur = 60 * zoom
      pen.shadowOffsetY = 22 * zoom
      pen.fillStyle = isDark ? mix(palette.dark, WHITE, 0.12) : '#fffefb'
      pen.fillRect(0, 0, card.width, card.height)
      pen.restore()
      pen.save()
      pen.beginPath()
      pen.rect(picture.x, picture.y, picture.width, picture.height)
      pen.clip()
      if (photo === null) {
        const light = pen.createLinearGradient(0, picture.y, picture.width, picture.height)
        light.addColorStop(0, palette.main)
        light.addColorStop(1, mix(palette.main, readableOn(palette.main) === WHITE ? '#000000' : WHITE, 0.24))
        pen.fillStyle = light
        pen.fillRect(picture.x, picture.y, picture.width, picture.height)
      } else {
        room = drawPhoto(pen, photo, picture, choices.photoX, choices.photoY)
      }
      pen.fillStyle = withAlpha(EMPTY_FILM, 1 - developed(moment))
      pen.fillRect(picture.x, picture.y, picture.width, picture.height)
      pen.restore()
      // A piece of tape holds it.
      pen.fillStyle = withAlpha(mix(palette.main, WHITE, 0.55), 0.72)
      pen.fillRect(card.width / 2 - 130, -34, 260, 72)
    })
    pen.restore()
    if (moment.start < FLASH) {
      pen.fillStyle = withAlpha(WHITE, 1 - moment.start / FLASH)
      pen.fillRect(0, 0, size.width, size.height)
    }
    return room
  },
  // The drawing gets its colours with the picture, and the words are written under it.
  enter: (drawing, part, { card }) => {
    const { pen, moment } = drawing
    if (card === undefined || !isOnPaper(part)) {
      openOut(pen, part, slowDown(comeIn(moment, part.name)))
      return
    }
    slideOut(drawing, card)
    if (part.name === 'art') {
      pen.globalAlpha *= developed(moment)
    } else {
      writeOut(pen, part, comeIn(moment, part.name))
    }
  }
}

function isOnPaper({ name }: WidgetBox): boolean {
  return name === 'art' || name === 'title' || name === 'date' || name === 'amount'
}

function developed({ start }: StudioMoment): number {
  return Math.min(1, Math.max(0, (start - OUT) / (1 - OUT)))
}

// Out of the camera, which is above the picture.
function slideOut({ pen, moment }: Drawing, card: Box) {
  const out = Math.min(1, Math.max(0, (moment.start - FLASH) / (OUT - FLASH)))
  pen.translate(0, (slowDown(out) - 1) * (card.y + card.height + 60))
}
