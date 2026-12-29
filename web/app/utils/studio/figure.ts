// The figures are drawn on a square of 32, and their feet are here.
const FIGURE_SIZE = 32
const FIGURE_GROUND = 30.6
const PIN = 'M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0'
// A photo from a phone is far larger than the picture needs.
const LARGEST_PHOTO = 2400
const SWINGS_PER_SECOND = 1.35

// The athlete of the sport, with the feet on the ground and a hat for the event.
// Thicker than usual, it is the shape for the lines around it.
export function drawAthlete({ pen, choices, colours, palette, moment }: Drawing, sport: string, x: number, ground: number, size: number, more = 0, colour = colours.art) {
  const figure = figureOf(sport)
  const swing = swingOf(moment)
  const scale = size / FIGURE_SIZE
  pen.save()
  pen.translate(x, ground - FIGURE_GROUND * scale)
  pen.scale(scale, scale)
  pen.fillStyle = colour
  pen.strokeStyle = colour
  pen.lineCap = 'round'
  pen.lineJoin = 'round'
  pen.beginPath()
  pen.arc(figure.head.x, figure.head.y, 3.1 + more / scale, 0, Math.PI * 2)
  pen.fill()
  for (const part of figure.parts) {
    pen.save()
    if (part.move === 'swing') {
      const [right = 0, down = 0] = part.joint.split(' ').map(parseFloat)
      turnAround(pen, { x: right, y: down }, part.turn * swing * Math.PI / 180)
    }
    pen.lineWidth = part.pen + 2 * more / scale
    pen.stroke(new Path2D(part.d))
    pen.restore()
  }
  pen.shadowBlur = 0
  if (choices.design === 'christmas') {
    drawSantaHat(pen, figure.head)
  }
  if (choices.design === 'newYear') {
    drawPartyHat(pen, figure.head, palette.main)
  }
  pen.restore()
}

// From 0 to 1 and back. The last step ends where the picture has its feet.
export function swingOf(moment: StudioMoment): number {
  return (0.5 - 0.5 * Math.cos((moment.second - FINISHED.second) * SWINGS_PER_SECOND * Math.PI * 2)) * (1 - appear(moment, 0.93, 1))
}

export function drawPin(pen: CanvasRenderingContext2D, x: number, y: number, size: number, colour: string) {
  pen.save()
  pen.translate(x, y)
  pen.scale(size / 24, size / 24)
  pen.strokeStyle = colour
  pen.lineWidth = 2.4
  pen.lineJoin = 'round'
  pen.stroke(new Path2D(PIN))
  pen.beginPath()
  pen.arc(12, 10, 3, 0, Math.PI * 2)
  pen.stroke()
  pen.restore()
}

// Fills the box and cuts off what is too much. Gives back how far the photo can still move.
export function drawPhoto(pen: CanvasRenderingContext2D, photo: ImageBitmap, box: Box, x: number, y: number): Spot {
  const scale = Math.max(box.width / photo.width, box.height / photo.height)
  const room = { x: photo.width * scale - box.width, y: photo.height * scale - box.height }
  pen.drawImage(photo, box.x - room.x * x, box.y - room.y * y, photo.width * scale, photo.height * scale)
  return room
}

export async function readPhoto(file: File): Promise<ImageBitmap> {
  const photo = await createImageBitmap(file)
  const scale = LARGEST_PHOTO / Math.max(photo.width, photo.height)
  if (scale >= 1) {
    return photo
  }
  const smaller = await createImageBitmap(photo, { resizeWidth: Math.round(photo.width * scale), resizeQuality: 'high' })
  photo.close()
  return smaller
}

// A shade over the whole picture, so the words on it can be read.
export function fillShade({ pen, size }: Drawing, colour: string, stops: [at: number, alpha: number][]) {
  const shade = pen.createLinearGradient(0, 0, 0, size.height)
  for (const [at, alpha] of stops) {
    shade.addColorStop(at, withAlpha(colour, alpha))
  }
  pen.fillStyle = shade
  pen.fillRect(0, 0, size.width, size.height)
}
