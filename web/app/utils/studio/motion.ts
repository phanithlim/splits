// The parts come one after the other in this order.
const ORDER: WidgetName[] = ['art', 'effort', 'note', 'title', 'amount', 'figures', 'place', 'date', 'mark']
// How much of the start one part needs for itself.
const ONE_PART = 0.4
const MARGIN = 30

// How far this part is on the way to its place, from 0 to 1.
export function comeIn({ start }: StudioMoment, name: WidgetName): number {
  const from = ORDER.indexOf(name) / (ORDER.length - 1) * (1 - ONE_PART)
  return Math.min(1, Math.max(0, (start - from) / ONE_PART))
}

export function slowDown(share: number): number {
  return 1 - (1 - share) ** 3
}

// Goes a little too far and comes back.
export function springTo(share: number): number {
  const rest = share - 1
  // The sum at the start is a very little under zero, and no circle can be that small.
  return Math.max(0, 1 + 2.7 * rest ** 3 + 1.7 * rest ** 2)
}

// Falls down and jumps twice.
export function bounceTo(share: number): number {
  if (share < 0.5) {
    return share ** 2 * 4
  }
  const jump = share < 0.8 ? { middle: 0.65, half: 0.15, high: 0.16 } : { middle: 0.9, half: 0.1, high: 0.05 }
  return 1 - jump.high * Math.max(0, 1 - ((share - jump.middle) / jump.half) ** 2)
}

// From -1 to 1, and always 0 in a picture. So what never stops is at its place there.
export function sway({ second }: StudioMoment, perSecond: number): number {
  return Math.sin((second - FINISHED.second) * perSecond * Math.PI * 2)
}

// The same drawing when all of its parts are there. Its lamps still shine.
export function whenDone(drawing: Drawing): Drawing {
  return { ...drawing, moment: { ...FINISHED, second: drawing.moment.second } }
}

export function turnAround(pen: CanvasRenderingContext2D, spot: Spot, turn: number, scale = 1) {
  pen.translate(spot.x, spot.y)
  pen.rotate(turn)
  pen.scale(scale, scale)
  pen.translate(-spot.x, -spot.y)
}

export function middleOf(box: Box): Spot {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

// Only what is inside this box is drawn. It can lie crooked, like its part.
function keepInside(pen: CanvasRenderingContext2D, middle: Spot, turn: number, inside: Box) {
  pen.translate(middle.x, middle.y)
  pen.rotate(turn)
  pen.beginPath()
  pen.rect(inside.x, inside.y, inside.width, inside.height)
  pen.rotate(-turn)
  pen.translate(-middle.x, -middle.y)
  pen.clip()
}

// The part rises out of a slit under it.
export function riseUp(pen: CanvasRenderingContext2D, box: WidgetBox, share: number) {
  if (share < 1) {
    const high = box.height + 2 * MARGIN
    keepInside(pen, middleOf(box), box.turn, { x: -box.width / 2 - MARGIN, y: -high / 2, width: box.width + 2 * MARGIN, height: high })
    pen.translate(0, high * (1 - share))
  }
}

// The part is written from the left to the right.
export function writeOut(pen: CanvasRenderingContext2D, box: WidgetBox, share: number) {
  if (share < 1) {
    const wide = box.width + 2 * MARGIN
    keepInside(pen, middleOf(box), box.turn, { x: -wide / 2, y: -box.height / 2 - MARGIN, width: wide * share, height: box.height + 2 * MARGIN })
  }
}

// The part opens from its middle to both sides.
export function openOut(pen: CanvasRenderingContext2D, box: WidgetBox, share: number) {
  if (share < 1) {
    const wide = (box.width + 2 * MARGIN) * share
    keepInside(pen, middleOf(box), box.turn, { x: -wide / 2, y: -box.height / 2 - MARGIN, width: wide, height: box.height + 2 * MARGIN })
  }
}
