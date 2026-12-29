const EDGE = 0.013
const SHADOW = { x: 0.62, y: 0.3 }
const SHADOW_WIDTH = 0.085
const RING = 28
const SPOKES = 5

interface Place {
  spot: Spot
  heading: number
  // The height of the person in steps of the ground.
  high: number
}

// From the body to the world: ahead is where the person looks.
function toWorld({ spot, heading, high }: Place, { ahead, right }: Joint): Spot {
  return {
    x: spot.x + high * (right * Math.cos(heading) + ahead * Math.sin(heading)),
    y: spot.y + high * (right * Math.sin(heading) - ahead * Math.cos(heading))
  }
}

function clothColours({ look, palette, colours }: Drawing): Record<Cloth, string> {
  const isDark = look.tone === 'dark'
  const shirt = colours.route.slice(0, 7)
  return {
    // Like a figure of clay, so it can be anyone.
    skin: isDark ? '#f2ebe2' : '#d9cfc2',
    hair: isDark ? '#39424a' : INK,
    shirt,
    shorts: isDark ? '#56636e' : mix(palette.deep, INK, 0.65),
    shoe: isNear(shirt, LAMP) ? WHITE : LAMP,
    bike: isDark ? WHITE : INK
  }
}

// The parts that are far away are drawn first, and each one is round.
export function drawPerson(drawing: Drawing, camera: Camera, person: Person, place: Place) {
  const { pen, look } = drawing
  const { high } = place
  const size = high * camera.scale
  const seen = (joint: Joint) => seenFrom(camera, toWorld(place, joint), joint.up * high)
  drawShadow(drawing, camera, person, place)

  const cloths = clothColours(drawing)
  const edge = look.tone === 'dark' ? '#0a0d0f' : WHITE
  const limbs = person.limbs.map(({ from, to, width, cloth }) => {
    const one = seen(from)
    const other = seen(to)
    return { one, other, width: width * size, colour: cloths[cloth], depth: (one.depth + other.depth) / 2 }
  })
  limbs.sort((one, other) => other.depth - one.depth)
  const middle = limbs.reduce((sum, limb) => sum + limb.depth, 0) / limbs.length
  const stroke = (one: Spot, other: Spot, width: number, colour: string) => {
    pen.strokeStyle = colour
    pen.lineWidth = width
    pen.beginPath()
    pen.moveTo(one.x, one.y)
    // A line without a length is not drawn everywhere, so it gets a very short one.
    pen.lineTo(other.x + 0.01, other.y)
    pen.stroke()
  }

  pen.save()
  pen.lineCap = 'round'
  pen.lineJoin = 'round'
  person.wheels.forEach(wheel => drawWheel(pen, wheel, seen, size, cloths.bike, edge))
  for (const { one, other, width } of limbs) {
    stroke(one, other, width + 2 * EDGE * size, edge)
  }
  for (const { one, other, width, colour, depth } of limbs) {
    // The far side of the body has less light.
    const shade = Math.min(0.32, Math.max(0, (depth - middle) / high * 1.6))
    stroke(one, other, width, mix(colour, INK, 0.06 + shade))
    const light = { x: -width * 0.16, y: -width * 0.17 }
    stroke({ x: one.x + light.x, y: one.y + light.y }, { x: other.x + light.x, y: other.y + light.y }, width * 0.46, mix(mix(colour, INK, shade * 0.6), WHITE, 0.28))
  }
  pen.restore()
}

// The sun is always at the same side of the world, so the shadow turns with the camera.
function drawShadow({ pen, look }: Drawing, camera: Camera, person: Person, place: Place) {
  const path = new Path2D()
  const onGround = (joint: Joint) => {
    const spot = toWorld(place, joint)
    return seenFrom(camera, { x: spot.x + joint.up * place.high * SHADOW.x, y: spot.y + joint.up * place.high * SHADOW.y })
  }
  for (const { from, to } of person.limbs) {
    const one = onGround(from)
    const other = onGround(to)
    path.moveTo(one.x, one.y)
    path.lineTo(other.x + 0.01, other.y)
  }
  pen.save()
  pen.lineCap = 'round'
  pen.strokeStyle = look.tone === 'dark' ? 'rgb(0 0 0 / 0.55)' : 'rgb(20 30 34 / 0.24)'
  // One stroke for all, so nothing is darker where two parts meet.
  pen.lineWidth = SHADOW_WIDTH * place.high * camera.scale
  pen.stroke(path)
  pen.restore()
}

function drawWheel(pen: CanvasRenderingContext2D, { middle, r, turn }: Wheel, seen: (joint: Joint) => SeenSpot, size: number, colour: string, edge: string) {
  const rim = new Path2D()
  const at = (angle: number, far: number) => seen({ ...middle, ahead: middle.ahead + Math.sin(angle) * far, up: middle.up + Math.cos(angle) * far })
  for (let part = 0; part <= RING; part++) {
    const spot = at(part / RING * Math.PI * 2, r)
    rim.lineTo(spot.x, spot.y)
  }
  const spokes = new Path2D()
  for (let spoke = 0; spoke < SPOKES; spoke++) {
    const angle = turn + spoke / SPOKES * Math.PI
    const one = at(angle, r)
    const other = at(angle, -r)
    spokes.moveTo(one.x, one.y)
    spokes.lineTo(other.x, other.y)
  }
  pen.strokeStyle = edge
  pen.lineWidth = 0.056 * size
  pen.stroke(rim)
  pen.strokeStyle = colour
  pen.lineWidth = 0.006 * size
  pen.stroke(spokes)
  pen.lineWidth = 0.026 * size
  pen.stroke(rim)
}
