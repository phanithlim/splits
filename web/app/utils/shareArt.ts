export interface Box {
  x: number
  y: number
  width: number
  height: number
}

// The figures are drawn on a square of 32, and their feet are here.
const FIGURE_SIZE = 32
const FIGURE_GROUND = 30.6
const PIN = 'M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0'
// Points closer than this make no difference on the picture.
const CLOSEST = 4
// A part of the flat map, about 4 cm. So nothing is divided by zero when I never moved.
const SMALLEST_ROUTE = 1e-9
const THINNEST_ROUTE = 7
// A photo from a phone is far larger than the picture needs.
const LARGEST_PHOTO = 2400

// One thin line, so small laps stay open.
export function drawRoute(pen: CanvasRenderingContext2D, spots: Spot[], box: Box, colour: string) {
  const left = Math.min(...spots.map(spot => spot.x))
  const top = Math.min(...spots.map(spot => spot.y))
  const wide = Math.max(...spots.map(spot => spot.x)) - left
  const high = Math.max(...spots.map(spot => spot.y)) - top
  const width = Math.max(THINNEST_ROUTE, Math.min(box.width, box.height) * 0.021)
  const scale = Math.min((box.width - width) / Math.max(wide, SMALLEST_ROUTE), (box.height - width) / Math.max(high, SMALLEST_ROUTE))
  const startX = box.x + (box.width - wide * scale) / 2
  const startY = box.y + (box.height - high * scale) / 2

  const path = smoothPath(spots.map(spot => ({ x: startX + (spot.x - left) * scale, y: startY + (spot.y - top) * scale })))
  pen.save()
  pen.lineCap = 'round'
  pen.lineJoin = 'round'
  pen.lineWidth = width
  pen.strokeStyle = colour
  pen.stroke(path)
  pen.restore()
}

// Round corners between the points, because a watch measures in small jumps.
function smoothPath(spots: Spot[]): Path2D {
  const path = new Path2D()
  const kept: Spot[] = []
  for (const spot of spots) {
    const last = kept[kept.length - 1]
    if (last === undefined || Math.hypot(spot.x - last.x, spot.y - last.y) >= CLOSEST) {
      kept.push(spot)
    }
  }
  kept.forEach((spot, index) => {
    const next = kept[index + 1]
    if (index === 0) {
      path.moveTo(spot.x, spot.y)
    } else if (next === undefined) {
      path.lineTo(spot.x, spot.y)
    } else {
      path.quadraticCurveTo(spot.x, spot.y, (spot.x + next.x) / 2, (spot.y + next.y) / 2)
    }
  })
  return path
}

// The athlete of the sport, with the feet on the ground.
export function drawAthlete(pen: CanvasRenderingContext2D, sport: string, middle: number, ground: number, size: number, colour: string) {
  const figure = figureOf(sport)
  const scale = size / FIGURE_SIZE
  pen.save()
  pen.translate(middle - size / 2, ground - FIGURE_GROUND * scale)
  pen.scale(scale, scale)
  pen.fillStyle = colour
  pen.strokeStyle = colour
  pen.lineCap = 'round'
  pen.lineJoin = 'round'
  pen.beginPath()
  pen.arc(figure.head.x, figure.head.y, 3.1, 0, Math.PI * 2)
  pen.fill()
  for (const part of figure.parts) {
    pen.lineWidth = part.pen
    pen.stroke(new Path2D(part.d))
  }
  pen.restore()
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
