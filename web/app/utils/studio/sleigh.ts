// The whole team in a box of 210 by 60, flying to the right.
const TEAM = { width: 210, height: 60 }
const FLIGHT_SECONDS = 7
const PAUSE_SECONDS = 4
const REINDEER = [100, 158]
const SPARKS = 16

const SLEIGH = 'M8 22c-6 0-7 9-1 11 4 1 5 9 10 11h40c7 0 11-6 11-14V20h-6c0 7-3 10-9 10H30C20 30 20 22 8 22z'
const RUNNER = 'M10 52h54c6 0 9-4 8-8M22 44v8M52 44v8'
const SACK = 'M20 30c-4-12 2-20 10-20s14 8 11 20z'
const DEER = 'M0 24c8-4 20-3 27-4l5-9c1-3 8-3 11 2l4 2-1 4-7 1c-3 7-4 12-9 14-8 3-20 3-27-1-4-2-6-6-3-9z'
const LEGS = 'M4 32l-7 12M9 34l-3 13M28 33l8 10M32 31l12 6'
const ANTLERS = 'M34 11c-1-5-5-6-5-11M32 5l-5-1M37 10c1-4-1-6 1-10M37 5l4-3'

// Once in a while a sleigh crosses the sky. In a picture it is just gone.
export function drawSleigh(drawing: Drawing) {
  const { pen, size, moment, colours } = drawing
  const at = moment.second % (FLIGHT_SECONDS + PAUSE_SECONDS) / FLIGHT_SECONDS
  if (at >= 1) {
    return
  }
  const scale = size.width / 700
  const wide = TEAM.width * scale
  const x = at * (size.width + 2 * wide) - wide
  // Over the moon, and under my words.
  const y = size.top + (330 - 130 * Math.sin(at * Math.PI)) * size.scale + Math.sin(moment.second * 4) * 6
  pen.save()
  pen.translate(x, y)
  pen.rotate(-0.16 * Math.cos(at * Math.PI))
  pen.scale(scale, scale)
  pen.translate(-TEAM.width / 2, -TEAM.height / 2)
  drawTrail(drawing)

  pen.fillStyle = colours.art
  pen.strokeStyle = colours.art
  pen.lineCap = 'round'
  pen.lineWidth = 1.4
  // The reins hold the whole team together.
  pen.stroke(new Path2D('M60 22Q90 34 112 26Q140 34 170 26'))
  pen.lineWidth = 2.6
  pen.stroke(new Path2D(RUNNER))
  pen.fill(new Path2D(SLEIGH))
  pen.fill(new Path2D(SACK))
  pen.beginPath()
  pen.ellipse(51, 21, 8, 11, 0, 0, Math.PI * 2)
  pen.fill()
  pen.save()
  pen.translate(52, 8)
  pen.scale(1.5, 1.5)
  pen.beginPath()
  pen.arc(0, 0, 3.4, 0, Math.PI * 2)
  pen.fill()
  drawSantaHat(pen, { x: 0, y: 0 })
  pen.restore()

  REINDEER.forEach((place, index) => {
    // They do not jump at the same time.
    const jump = Math.sin(moment.second * 9 + index * 1.4) * 2.5
    pen.save()
    pen.translate(place, 4 + jump)
    pen.strokeStyle = colours.art
    pen.fill(new Path2D(DEER))
    pen.lineWidth = 2.4
    pen.stroke(new Path2D(LEGS))
    pen.lineWidth = 1.7
    pen.stroke(new Path2D(ANTLERS))
    // The first one has a red nose.
    if (index === REINDEER.length - 1) {
      pen.fillStyle = '#f0484e'
      pen.beginPath()
      pen.arc(47, 16, 2.6, 0, Math.PI * 2)
      pen.fill()
    }
    pen.restore()
  })
  pen.restore()
}

function drawTrail({ pen, moment }: Drawing) {
  pen.save()
  pen.fillStyle = LAMP
  for (let spark = 0; spark < SPARKS; spark++) {
    const age = (moment.second * 0.8 + chance(spark + 20)) % 1
    pen.globalAlpha = (1 - age) * 0.9
    pen.beginPath()
    pen.arc(6 - age * 110, 44 + (chance(spark + 60) - 0.5) * 24 + age * 14, 1 + chance(spark + 90) * 1.6, 0, Math.PI * 2)
    pen.fill()
  }
  pen.restore()
}
