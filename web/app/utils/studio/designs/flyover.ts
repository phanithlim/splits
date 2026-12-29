const ROUTE = 15
const FLOORS = 4
const FLOOR = 3.5
// How large I am from far away, and how much I grow when the camera is near.
const PERSON = { far: 130, least: 95, grows: 43 }
// The scale of the ground on the way.
const WIDEST = 0.9
const CLOSEST = 2.1
// A video is a little quicker than life.
const QUICKER = 1.2
const JOY_FROM = 0.975
const FIRST_STEP = 0.012

// I run over the real streets, and a camera flies around me. The whole way is seen at the end.
export const flyoverDesign: StudioDesign = {
  name: 'Flyover',
  style: 'route',
  look: { colour: '#f5a623', tone: 'dark', effect: 'none' },
  drawings: ['route'],
  line: 'plain',
  hasEffort: true,
  takesPhoto: false,
  size: null,
  greeting: noGreeting,
  wayStarts: 1.2,
  isSteady: true,
  colours: (palette, tone) => toneColours(palette, tone),
  layOut: (drawing) => {
    const { size, choices } = drawing
    const s = size.scale
    const box = safeBox(drawing)
    const words = wordWidgets(drawing, { letters: { amount: 220 } })
    const row = dateRow(drawing, words, box, box.y + box.height)
    const widgets = [...row.widgets]
    let bottom = row.top
    if (!choices.hidden.includes('effort')) {
      const high = 84 * s
      widgets.push(placed(effortWidget(drawing, box.width, high, true), box.x, bottom - high))
      bottom -= high + 44 * s
    }
    const text = stackUp(drawing, words, ['place', 'figures', 'amount', 'title'], box, bottom)
    const note = stackDown(drawing, words, ['note'], box, box.y)
    const top = Math.max(note.end, box.y)
    const free = { ...box, y: top, height: Math.max(200, text.top - 40 * s - top) }
    const floor = { low: text.top, rise: 0 }
    return { floor, widgets: [flightWidget(drawing, free, text.top), ...note.widgets, ...widgets, ...text.widgets] }
  },
  drawBackground: ({ pen, size, palette, look }) => {
    pen.fillStyle = behindOf(palette, look.tone)
    pen.fillRect(0, 0, size.width, size.height)
    return NO_ROOM
  },
  enter: ({ pen, moment }, part) => {
    if (part.name !== 'art') {
      const share = slowDown(comeIn(moment, part.name))
      pen.globalAlpha *= share
      pen.translate((1 - share) * -60, 0)
    }
  }
}

function behindOf(palette: Palette, tone: StudioTone): string {
  return tone === 'dark' ? palette.dark : palette.pale
}

function flightWidget(drawing: Drawing, box: Box, words: number): PlacedWidget {
  const { card, pen, size, moment, palette, look } = drawing
  const [way] = card.ways
  return {
    name: 'art',
    ...box,
    draw: (x, y) => {
      if (way === undefined) {
        return
      }
      pen.translate(x - box.x, y - box.y)
      const line = routeLine(way.route, groundFit(way.route))
      const close = closenessOf(moment)
      const pace = paceOf(drawing, line)
      const high = (PERSON.far * (1 - close) + pace.high * close) * size.scale
      const camera = cameraAt(drawing, line, box, high * 0.8, pace.near)
      const done = partOfLine(line, moment.share)
      const me = done[done.length - 1]
      pen.save()
      drawGround(drawing, camera)
      drawWay(drawing, line, done, camera)
      // What stands before me is drawn after me.
      const things = [...signsOf(drawing, line, camera), finishOf(drawing, line, camera)]
      if (me !== undefined) {
        things.push({ depth: seenFrom(camera, me).depth, draw: () => drawMe(drawing, line, camera, me, high, pace.speed) })
      }
      things.sort((one, other) => other.depth - one.depth)
      things.forEach(thing => thing.draw())
      pen.restore()
      // Calm behind the words.
      const low = words / size.height
      fillShade(drawing, behindOf(palette, look.tone), [[0, 0], [low * 0.9, 0], [Math.min(0.98, low * 1.03), 0.86], [1, 0.97]])
    }
  }
}

interface Pace {
  near: number
  high: number
  // In my own heights for each second.
  speed: number
}

// A long way in a short video is seen from farther away, so the ground does not rush under my feet.
function paceOf({ card, moment, size }: Drawing, line: Spot[]): Pace {
  const speed = lengthOf(line) / moment.waySeconds
  const wanted = usualSpeed(travelOf(card.sport)) * QUICKER * size.scale
  // The scale where the ground goes at the wanted speed for a person who grows with it.
  const rest = speed - PERSON.grows * wanted
  const near = rest <= 0 ? CLOSEST : Math.min(CLOSEST, Math.max(WIDEST, PERSON.least * wanted / rest))
  const high = PERSON.least + PERSON.grows * near
  return { near, high, speed: speed * near / (high * size.scale) }
}

function drawGround(drawing: Drawing, camera: Camera) {
  const { pen, streets, palette, look, moment } = drawing
  const isDark = look.tone === 'dark'
  const behind = behindOf(palette, look.tone)
  pen.save()
  lieDown(pen, camera)
  if (streets === null) {
    drawNet(pen, withAlpha(palette.main, 0.3))
    endSoftly(pen, behind)
  } else {
    pen.save()
    // Close to me the streets are wide, so they are calmer than my route.
    pen.globalAlpha *= 1 - 0.38 * closenessOf(moment)
    pen.drawImage(groundPicture(streets, isDark ? palette.bright : palette.main, isDark, behind), 0, 0)
    pen.restore()
  }
  // A light on the ground follows me.
  const { target } = camera
  const light = pen.createRadialGradient(target.x, target.y, 0, target.x, target.y, 420)
  light.addColorStop(0, withAlpha(palette.main, (isDark ? 0.34 : 0.2) * closenessOf(moment)))
  light.addColorStop(1, withAlpha(palette.main, 0))
  pen.fillStyle = light
  pen.fillRect(target.x - 420, target.y - 420, 840, 840)
  pen.restore()
}

// Until the streets are there, the ground is a net.
function drawNet(pen: CanvasRenderingContext2D, colour: string) {
  pen.strokeStyle = colour
  pen.lineWidth = 3
  pen.beginPath()
  for (let at = 0; at <= GROUND; at += 100) {
    pen.moveTo(at, 0)
    pen.lineTo(at, GROUND)
    pen.moveTo(0, at)
    pen.lineTo(GROUND, at)
  }
  pen.stroke()
}

// The way behind me is a low wall in full colour, and the way before me lies flat.
function drawWay(drawing: Drawing, line: Spot[], done: Spot[], camera: Camera) {
  const { pen, colours, look, palette, size } = drawing
  const isDark = look.tone === 'dark'
  const colour = colours.route.slice(0, 7)
  const width = ROUTE * size.scale / camera.scale
  const stroke = (path: Path2D, wide: number, paint: string, up: number) => {
    pen.save()
    lieDown(pen, camera, up)
    pen.lineCap = 'round'
    pen.lineJoin = 'round'
    pen.lineWidth = wide
    pen.strokeStyle = paint
    pen.stroke(path)
    pen.restore()
  }
  const whole = smoothPath(line)
  stroke(whole, width * 1.7, isDark ? 'rgb(0 0 0 / 0.5)' : withAlpha(WHITE, 0.8), 0)
  stroke(whole, width * 0.7, mix(behindOf(palette, look.tone), colour, 0.5), 0)
  if (done.length > 1) {
    const path = smoothPath(done)
    // The same height on the picture from near and far.
    const step = FLOOR * size.scale / camera.scale
    for (let floor = 0; floor < FLOORS; floor++) {
      stroke(path, width, mix(colour, INK, 0.55 - floor * 0.06), floor * step)
    }
    stroke(path, width, colour, FLOORS * step)
    stroke(path, width * 0.3, mix(colour, WHITE, 0.45), FLOORS * step)
  }
}

// I stand at the start, go, and have my arms up at the finish.
function drawMe(drawing: Drawing, line: Spot[], camera: Camera, me: Spot, high: number, speed: number) {
  const { card, moment } = drawing
  const travel = travelOf(card.sport)
  const { perSecond, reach } = stepsAt(travel, speed)
  // A whole number, so the end is always the same.
  const steps = Math.round(perSecond * moment.waySeconds)
  const joy = slowDown(appear(moment, JOY_FROM, 1))
  const person = personOf(travel, moment.share * steps + 0.13, { moving: appear(moment, 0, FIRST_STEP), joy, reach })
  // A bike cannot turn on its place.
  const turned = travel === 'ride' ? 0 : joy
  drawPerson(drawing, camera, person, { spot: me, heading: myHeading(line, moment, camera, turned), high: high / camera.scale })
}
