const FLAKES = 90
const ROCKETS = 7
const ROCKET_SECONDS = 3.2
const SPARKS = 28
const LAMP_GAP = 34
const LAMP_COLOURS = ['#ffd166', '#ff5d5d', '#5fe3a1', '#6cc8ff']

export function drawEffect(drawing: Drawing) {
  if (drawing.look.effect === 'snow') {
    drawSnow(drawing)
  }
  if (drawing.look.effect === 'fireworks') {
    drawFireworks(drawing)
  }
  if (lampPlace(drawing) === 'top') {
    drawGarland(drawing)
  }
}

// The lights hang on the route, on the effort line, or across the top when there is no line.
export function lampPlace({ look, design, choices }: Drawing): 'none' | 'route' | 'effort' | 'top' {
  if (look.effect !== 'lights') {
    return 'none'
  }
  if (look.drawing === 'route' && design.line !== 'lamps') {
    return 'route'
  }
  return design.hasEffort && !choices.hidden.includes('effort') ? 'effort' : 'top'
}

function drawGarland(drawing: Drawing) {
  const { pen, size, colours } = drawing
  const low = Math.max(30, size.top * 0.45)
  const line = Array.from({ length: 61 }, (_, index) => {
    const at = index / 60
    return { x: at * size.width, y: low + Math.abs(Math.sin(at * Math.PI * 3)) * 60 }
  })
  pen.save()
  pen.strokeStyle = colours.artQuiet
  pen.lineWidth = 3
  pen.stroke(smoothPath(line))
  pen.restore()
  drawLamps(drawing, line, 1.6)
}

function drawSnow({ pen, size, moment, colours }: Drawing) {
  pen.save()
  // White snow is not seen on paper.
  pen.fillStyle = colours.flake
  for (let flake = 0; flake < FLAKES; flake++) {
    const near = chance(flake + 1)
    const fall = (chance(flake + 200) + moment.second * (0.03 + near * 0.05)) % 1
    const sway = Math.sin(moment.second * 0.9 + flake) * 18
    pen.globalAlpha = 0.25 + near * 0.55
    pen.beginPath()
    pen.arc(chance(flake + 400) * size.width + sway, fall * size.height, 2.5 + near * 6, 0, Math.PI * 2)
    pen.fill()
  }
  pen.restore()
}

// A wide faint line under a thin one glows, and is much faster than a shadow.
function strokeSpark(pen: CanvasRenderingContext2D, path: Path2D, strength: number) {
  pen.globalAlpha = strength * 0.22
  pen.lineWidth = 17
  pen.stroke(path)
  pen.globalAlpha = strength
  pen.lineWidth = 5
  pen.stroke(path)
}

function drawFireworks({ pen, size, moment, colours, choices }: Drawing) {
  if (moment.secondsLeft > 0) {
    return
  }
  // It is their night.
  const large = choices.design === 'newYear' ? 1.7 : 1
  pen.save()
  pen.lineCap = 'round'
  for (let rocket = 0; rocket < ROCKETS; rocket++) {
    const flown = moment.second / ROCKET_SECONDS + chance(rocket + 11)
    const age = flown % 1
    // Each time from another place, so a long video does not repeat itself.
    const flight = rocket + Math.floor(flown) * ROCKETS
    const x = (0.1 + chance(flight + 31) * 0.8) * size.width
    const top = (0.07 + chance(flight + 51) * 0.36) * size.height
    const path = new Path2D()
    pen.strokeStyle = String(colours.sparks[rocket % colours.sparks.length])
    if (age < 0.25) {
      // It climbs first.
      const climbed = age / 0.25
      const y = top + (1 - climbed) * size.height * 0.16
      path.moveTo(x, y)
      path.lineTo(x, y + 46)
      strokeSpark(pen, path, climbed * 0.8)
      continue
    }
    const opened = (age - 0.25) / 0.75
    const reach = (70 + chance(flight + 71) * 90) * large * (1 - (1 - opened) ** 3)
    for (let spark = 0; spark < SPARKS; spark++) {
      const angle = spark / SPARKS * Math.PI * 2
      const far = reach * (spark % 2 === 0 ? 1 : 0.62)
      const near = far * (0.72 + opened * 0.18)
      const drop = opened * opened * 26
      path.moveTo(x + Math.cos(angle) * near, top + Math.sin(angle) * near + drop)
      path.lineTo(x + Math.cos(angle) * far, top + Math.sin(angle) * far + drop)
    }
    strokeSpark(pen, path, (1 - opened) ** 0.8)
  }
  pen.restore()
}

// The same distance between all lamps, also on a long straight part.
function lampSpots(line: Spot[], gap: number): Spot[] {
  const spots: Spot[] = []
  let since = gap
  line.forEach((spot, index) => {
    const before = line[index - 1]
    if (before === undefined) {
      return
    }
    const length = Math.hypot(spot.x - before.x, spot.y - before.y)
    let at = gap - since
    while (at < length) {
      const share = at / length
      spots.push({ x: before.x + (spot.x - before.x) * share, y: before.y + (spot.y - before.y) * share })
      at += gap
    }
    since = gap - (at - length)
  })
  return spots
}

// Small lamps on the line, some brighter than others.
export function drawLamps({ pen, moment, colours, zoom }: Drawing, line: Spot[], large = 1, gap = LAMP_GAP) {
  const strength = pen.globalAlpha
  pen.save()
  lampSpots(line, gap).forEach((spot, lamp) => {
    const colour = String(LAMP_COLOURS[lamp % LAMP_COLOURS.length])
    const glow = 0.5 + 0.5 * Math.sin(moment.second * 3.2 + lamp * 1.9)
    pen.fillStyle = lamp % 4 === 0 ? colours.route : colour
    pen.shadowColor = colour
    pen.shadowBlur = (10 + glow * 16) * zoom
    pen.globalAlpha = strength * (0.55 + glow * 0.45)
    pen.beginPath()
    pen.arc(spot.x, spot.y, (6 + glow * 3) * large, 0, Math.PI * 2)
    pen.fill()
  })
  pen.restore()
}
