// A small athlete for each sport, drawn with a round pen in a box of 32 by 32.
export interface FigurePart {
  d: string
  pen: number
  // The class of the movement in SportFigure.vue. Empty when the part stays still.
  move: '' | 'swing' | 'spin' | 'press' | 'lift' | 'rope'
  // The point that a part turns around.
  joint: string
  turn: number
}

export interface Figure {
  head: { x: number, y: number }
  parts: FigurePart[]
}

const BODY = 3
const THING = 1.6

function body(d: string): FigurePart {
  return { d, pen: BODY, move: '', joint: '', turn: 0 }
}

// An arm or a leg swings by this many degrees, and back.
function limb(d: string, joint: string, turn: number): FigurePart {
  return { d, pen: BODY, move: 'swing', joint, turn }
}

function thing(d: string): FigurePart {
  return { d, pen: THING, move: '', joint: '', turn: 0 }
}

function wheel(x: number): FigurePart {
  const d = `M${x + 5.5} 24.5 a5.5 5.5 0 1 1 -11 0 a5.5 5.5 0 1 1 11 0 M${x} 19 V30`
  return { d, pen: THING, move: 'spin', joint: `${x}px 24.5px`, turn: 0 }
}

const RUNNING = [
  body('M19 10 L15.5 18'),
  limb('M19 10.5 L23 14.5 L26.5 12', '19px 10.5px', 70),
  limb('M19 10.5 L13.5 11.5 L11 15.5', '19px 10.5px', -60),
  limb('M15.5 18 L21 20.5 L20 27.5', '15.5px 18px', 55),
  limb('M15.5 18 L13 24 L6 25.5', '15.5px 18px', -45)
]

const runner: Figure = { head: { x: 21, y: 5 }, parts: RUNNING }

const treadmill: Figure = {
  head: { x: 21, y: 5 },
  parts: [...RUNNING, thing('M4 31 H26 L30 14 H26.5')]
}

const walker: Figure = {
  head: { x: 16.5, y: 4.5 },
  parts: [
    body('M16 10 L15.5 18.5'),
    limb('M16 10.5 L19.5 14 L21.5 17.5', '16px 10.5px', 50),
    limb('M16 10.5 L12.5 14 L11 17.5', '16px 10.5px', -50),
    limb('M15.5 18.5 L18.5 24 L20.5 30', '15.5px 18.5px', 34),
    limb('M15.5 18.5 L14 24.5 L10 29.5', '15.5px 18.5px', -34)
  ]
}

const hiker: Figure = {
  head: { x: 16, y: 4.5 },
  parts: [
    body('M15.5 10 L14.5 18.5 M10.5 10.5 L9.5 15.5'),
    limb('M15.5 10.5 L19 14.5 L23 14', '15.5px 10.5px', 12),
    limb('M14.5 18.5 L18.5 23.5 L19 30', '14.5px 18.5px', 30),
    limb('M14.5 18.5 L13 24.5 L9.5 29.5', '14.5px 18.5px', -30),
    { d: 'M22.8 11 L26 30.5', pen: THING, move: 'swing', joint: '26px 30.5px', turn: 10 }
  ]
}

const climber: Figure = {
  head: { x: 15, y: 4 },
  parts: [
    body('M14 9.5 L12.5 17'),
    limb('M14 10 L18 12.5 L21 10.5', '14px 10px', 30),
    limb('M14 10 L10.5 13.5 L9.5 17', '14px 10px', -30),
    limb('M12.5 17 L18 18 L17 23.8', '12.5px 17px', 14),
    limb('M12.5 17 L11.5 23.5 L9 29.3', '12.5px 17px', -20),
    thing('M4 31.2 H13 V25.6 H21 V20 H29')
  ]
}

const cyclist: Figure = {
  head: { x: 21.5, y: 5.5 },
  parts: [
    wheel(7),
    wheel(25),
    thing('M7 24.5 L12 17.5 L22.5 17.5 L25 24.5 M12 17.5 L15.5 24.5 L22.5 17.5 M22.5 17.5 L21.5 14.5 H24.5'),
    body('M18.5 9.5 L11.5 14.5'),
    body('M18.5 9.5 L19.5 14 L23.5 14.5'),
    limb('M11.5 14.5 L17.5 18 L15.5 24', '11.5px 14.5px', 14)
  ]
}

const lifter: Figure = {
  head: { x: 16, y: 9.5 },
  parts: [
    body('M16 15 L16 21 M16 21 L11.5 25 L11 30 M16 21 L20.5 25 L21 30'),
    { d: 'M16 15 L10 12.5 L9 4 M16 15 L22 12.5 L23 4', pen: BODY, move: 'press', joint: '16px 15px', turn: 0 },
    { d: 'M2 4 H30 M5 0.8 V7.2 M27 0.8 V7.2', pen: 2, move: 'lift', joint: '', turn: 0 }
  ]
}

const jumper: Figure = {
  head: { x: 16, y: 5 },
  parts: [
    body('M16 10 L16 18'),
    body('M16 10.5 L11.5 14 L8 14 M16 10.5 L20.5 14 L24 14'),
    body('M16 18 L13.5 22.5 L14 27 M16 18 L18.5 22.5 L18 27'),
    { d: 'M8 14 C1 24 5 31 16 31 C27 31 31 24 24 14', pen: THING, move: 'rope', joint: '16px 14px', turn: 0 }
  ]
}

const swimmer: Figure = {
  head: { x: 23, y: 16 },
  parts: [
    body('M18 18.5 L6 21'),
    limb('M18 18.5 L16 11 L22.5 8.5', '18px 18.5px', 40),
    thing('M2 27 q3.5 -3.5 7 0 t7 0 t7 0 t7 0')
  ]
}

const stretcher: Figure = {
  head: { x: 16, y: 5 },
  parts: [
    body('M16 10 L16 18.5'),
    limb('M16 10.5 L10.5 9.5 L6.5 4', '16px 10.5px', -70),
    limb('M16 10.5 L21.5 9.5 L25.5 4', '16px 10.5px', 70),
    limb('M16 18.5 L12 24 L9 30', '16px 18.5px', -16),
    limb('M16 18.5 L20 24 L23 30', '16px 18.5px', 16)
  ]
}

// COROS has many sports. Those without an own drawing get the last one.
export function figureOf(sport: string): Figure {
  const name = sport.toLowerCase()
  if (name.includes('indoor run')) {
    return treadmill
  }
  if (name.includes('run')) {
    return runner
  }
  if (name.includes('walk')) {
    return walker
  }
  if (name.includes('strength')) {
    return lifter
  }
  if (name.includes('rope')) {
    return jumper
  }
  if (name.includes('cycling') || name.includes('bike')) {
    return cyclist
  }
  if (name.includes('floor') || name.includes('stair')) {
    return climber
  }
  if (name.includes('hike') || name.includes('climb')) {
    return hiker
  }
  if (name.includes('swim') || name.includes('water')) {
    return swimmer
  }
  return stretcher
}
