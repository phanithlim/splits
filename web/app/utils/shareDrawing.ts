interface SizeRules {
  name: string
  width: number
  height: number
  // An app writes its own things over the top and bottom of a story.
  top: number
  bottom: number
  // Of the text.
  scale: number
}

interface Colours {
  text: string
  quiet: string
  art: string
  route: string
}

export const SHARE_SIZES: Record<ShareSize, SizeRules> = {
  story: { name: 'Story', width: 1080, height: 1920, top: 230, bottom: 270, scale: 1.08 },
  post: { name: 'Post', width: 1080, height: 1350, top: 90, bottom: 80, scale: 0.92 },
  square: { name: 'Square', width: 1080, height: 1080, top: 70, bottom: 70, scale: 0.76 }
}
const STICKER: SizeRules = { name: 'Sticker', width: 1080, height: 1080, top: 40, bottom: 40, scale: 0.86 }

// A picture looks the same for everyone, so it does not follow the light or dark page.
const INK = '#151b1d'
const PAPER = '#f3f5f4'
const WHITE = '#ffffff'
const FIELDS: Record<Kind, string> = { run: '#d2451e', strength: '#2a6fc9', other: '#4d6366' }
// Bright enough for a photo. The other sports have no colour of their own.
const ROUTES_ON_PHOTO: Record<Kind, string> = { run: '#f0592f', strength: '#5b9bee', other: WHITE }
const ROUTE_ON_PHOTO = 420
const SIDE = 84
const EFFORT_SHARE = 0.11

export function sizeOf(choices: ShareChoices): SizeRules {
  return choices.style === 'sticker' ? STICKER : SHARE_SIZES[choices.size]
}

function coloursOf(card: ShareCard, choices: ShareChoices): Colours {
  if (choices.style === 'poster' && choices.photo === null) {
    return { text: INK, quiet: '#5c6b6d', art: FIELDS[card.kind], route: FIELDS[card.kind] }
  }
  const isOnColour = choices.style === 'split' && choices.photo === null
  const route = isOnColour ? WHITE : ROUTES_ON_PHOTO[card.kind]
  return { text: WHITE, quiet: 'rgb(255 255 255 / 0.72)', art: WHITE, route }
}

// Draws from the bottom up and gives back where the text begins.
function drawWords(pen: CanvasRenderingContext2D, card: ShareCard, choices: ShareChoices, colours: Colours): number {
  const { width, height, bottom, scale } = sizeOf(choices)
  const widest = width - 2 * SIDE
  let y = height - bottom
  pen.fillStyle = colours.text
  const name = textWidth(pen, 'Splits', 'hero', 46 * scale)
  drawText(pen, 'Splits', width - SIDE - name, y, 'hero', 46 * scale, name + 1)
  pen.fillStyle = colours.quiet
  const date = formatDate(card.date, { day: 'numeric', month: 'long', year: 'numeric' })
  drawText(pen, date, SIDE, y, 'plain', 36 * scale, widest - name - 40)
  y -= 54 * scale

  const place = choices.place.trim()
  if (place !== '') {
    const pin = 44 * scale
    drawPin(pen, SIDE - 5 * scale, y - pin * 0.84, pin, colours.text)
    pen.fillStyle = colours.text
    drawText(pen, place, SIDE + pin + 6 * scale, y, 'strong', 44 * scale, widest - pin - 6 * scale)
    y -= 64 * scale
  }

  const figures = card.figures.filter(figure => choices.figures.includes(figure.name))
  if (figures.length > 0) {
    y -= 22 * scale
    const column = widest / MOST_FIGURES
    figures.forEach((figure, index) => {
      pen.fillStyle = colours.text
      drawText(pen, figure.value, SIDE + index * column, y, 'strong', 66 * scale, column - 24)
      pen.fillStyle = colours.quiet
      drawText(pen, figure.name, SIDE + index * column, y - 70 * scale, 'plain', 34 * scale, column - 24)
    })
    y -= 140 * scale
  }

  pen.fillStyle = colours.text
  const unit = textWidth(pen, card.amount.unit, 'strong', 84 * scale)
  const spaceForUnit = card.amount.unit === '' ? 0 : unit + 24 * scale
  const wanted = textWidth(pen, card.amount.value, 'hero', 268 * scale)
  const large = 268 * scale * Math.min(1, (widest - spaceForUnit) / wanted)
  // Digits have empty space at their left side.
  drawText(pen, card.amount.value, SIDE - large * 0.03, y, 'hero', large, widest)
  const end = SIDE + textWidth(pen, card.amount.value, 'hero', large)
  drawText(pen, card.amount.unit, end + 16 * scale, y, 'strong', 84 * scale, unit + 1)
  y -= large * 0.76

  const title = choices.title.trim()
  if (title !== '') {
    y -= 26 * scale
    drawText(pen, title, SIDE, y, 'strong', 58 * scale, widest)
    y -= 48 * scale
  }
  return y
}

// The effort line, from side to side.
function effortPath(card: ShareCard, from: number, to: number, low: number, rise: number): Path2D {
  const path = new Path2D()
  card.effort.forEach((point, index) => {
    const x = from + point.at * (to - from)
    const y = low - point.high * rise
    if (index === 0) {
      path.moveTo(from, y)
    }
    path.lineTo(x, y)
  })
  return path
}

// How high the line is under the feet of the athlete.
function groundAt(card: ShareCard, middle: number, half: number): number {
  const under = card.effort.filter(point => Math.abs(point.at - middle) <= half)
  return Math.max(0, ...under.map(point => point.high))
}

// Gives back how far the photo can still move.
export function drawShare(canvas: HTMLCanvasElement, card: ShareCard, choices: ShareChoices, pixels: number): Spot {
  const size = sizeOf(choices)
  const { width, height, scale } = size
  const zoom = pixels / width
  canvas.width = pixels
  canvas.height = Math.round(height * zoom)
  const pen = canvas.getContext('2d')
  if (pen === null) {
    return { x: 0, y: 0 }
  }
  pen.scale(zoom, zoom)

  const colours = coloursOf(card, choices)
  const photo = choices.style === 'sticker' ? null : choices.photo
  const everything: Box = { x: 0, y: 0, width, height }
  // The words decide how much is left for the drawing, so they are measured first.
  const words = drawWords(pen, card, choices, colours)
  pen.clearRect(0, 0, width, height)

  const rise = height * EFFORT_SHARE
  const low = words - 44 * scale
  let room = { x: 0, y: 0 }
  if (choices.style === 'split') {
    const cut = effortPath(card, 0, width, low, rise)
    cut.lineTo(width, height)
    cut.lineTo(0, height)
    cut.closePath()
    pen.fillStyle = FIELDS[card.kind]
    pen.fillRect(0, 0, width, height)
    if (photo !== null) {
      room = drawPhoto(pen, photo, { ...everything, height: low }, choices.photoX, choices.photoY)
    }
    pen.fillStyle = INK
    pen.fill(cut)
  } else {
    if (choices.style === 'poster') {
      pen.fillStyle = PAPER
      pen.fillRect(0, 0, width, height)
    }
    if (photo !== null) {
      room = drawPhoto(pen, photo, everything, choices.photoX, choices.photoY)
      const shade = pen.createLinearGradient(0, words - 420 * scale, 0, height)
      shade.addColorStop(0, 'rgb(12 16 17 / 0)')
      shade.addColorStop(0.45, 'rgb(12 16 17 / 0.72)')
      shade.addColorStop(1, 'rgb(12 16 17 / 0.88)')
      pen.fillStyle = shade
      pen.fillRect(0, 0, width, height)
    }
    if (choices.style === 'sticker') {
      // White words stay readable on a bright photo.
      pen.shadowColor = 'rgb(0 0 0 / 0.45)'
      pen.shadowBlur = 22 * zoom
    }
    pen.lineWidth = 7
    pen.lineJoin = 'round'
    pen.strokeStyle = colours.art
    pen.stroke(effortPath(card, SIDE, width - SIDE, low, rise))
  }

  drawArt(pen, card, choices, colours, { low, rise })
  drawWords(pen, card, choices, colours)
  return room
}

// The route, or the athlete when there is none. A photo shows me already.
function drawArt(pen: CanvasRenderingContext2D, card: ShareCard, choices: ShareChoices, colours: Colours, { low, rise }: { low: number, rise: number }) {
  const { width, top } = sizeOf(choices)
  const hasPhoto = choices.photo !== null && choices.style !== 'sticker'
  const route = choices.showsRoute ? card.route : []
  const free = low - rise - 50 - top
  if (route.length > 1) {
    const small = Math.min(ROUTE_ON_PHOTO, free)
    const box = hasPhoto
      ? { x: width - SIDE - small, y: top, width: small, height: small }
      : { x: SIDE, y: top, width: width - 2 * SIDE, height: free }
    drawRoute(pen, route, box, colours.route)
    return
  }
  if (hasPhoto) {
    return
  }
  const figure = Math.min(620, low - rise - top)
  const isWide = choices.style === 'split'
  const across = isWide ? width : width - 2 * SIDE
  const ground = low - rise * groundAt(card, 0.5, figure * 0.32 / across)
  drawAthlete(pen, card.sport, width / 2, ground, figure, colours.art)
}
