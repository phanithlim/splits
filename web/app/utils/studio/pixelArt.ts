// Small pictures made of squares, for the games. A is the first colour, B the second.
const RUNNER_STEP = [
  '....BBBB....',
  '...BBBBBB...',
  '...BBBBBB...',
  '....BBBB....',
  '...AAAA.....',
  '.BAAAAAAB...',
  'BB.AAAA.BB..',
  'B..AAAA.....',
  '..AAAAA.....',
  '..BBBBBB....',
  '.BBB..BBB...',
  'BBB.....BB..',
  'BB......BBB.',
  'B...........'
]
const RUNNER_PASS = [
  '....BBBB....',
  '...BBBBBB...',
  '...BBBBBB...',
  '....BBBB....',
  '...AAAA.....',
  '..AAAAAB....',
  '..BAAAAB....',
  '..BAAAB.....',
  '...AAAA.....',
  '...BBBB.....',
  '...BBBB.....',
  '..BB.BB.....',
  '.BB..BB.....',
  '.....BBB....'
]
const RIDER_STEP = [
  '......BBBB....',
  '.....BBBBBB...',
  '.....BBBBBB...',
  '......BBBB....',
  '....AAAA......',
  '...AAAAABB....',
  '..AAAA...BB...',
  '..BBBBB...B...',
  '..BB.BBB..B...',
  '.BBB..BB..BBB.',
  'B...B.BB.B...B',
  'B.A.BBBBBB.A.B',
  'B...B....B...B',
  '.BBB......BBB.'
]
const RIDER_PASS = [
  '......BBBB....',
  '.....BBBBBB...',
  '.....BBBBBB...',
  '......BBBB....',
  '....AAAA......',
  '...AAAAABB....',
  '..AAAA...BB...',
  '..BBB.....B...',
  '...BBBB...B...',
  '.BBBBBB...BBB.',
  'B.A.BB...B.A.B',
  'B...BBBBBB...B',
  'B...B.BB.B...B',
  '.BBB......BBB.'
]
const CLOUD = [
  '....AAAA......',
  '..AAAAAAAA....',
  '.AAAAAAAAAAA..',
  'AAAAAAAAAAAAAA'
]
const FLAG = [
  'BAAAAA..',
  'BAAAAAA.',
  'BAAAAAAA',
  'BAAAAAA.',
  'BAAAAA..'
]
const COIN = [
  '.AAAA.',
  'AABBAA',
  'AABBAA',
  'AABBAA',
  'AABBAA',
  '.AAAA.'
]

export const PIXEL_ART = { runnerStep: RUNNER_STEP, runnerPass: RUNNER_PASS, riderStep: RIDER_STEP, riderPass: RIDER_PASS, cloud: CLOUD, flag: FLAG, coin: COIN }

// From its bottom left corner, as things stand on the ground.
export function drawPixels(pen: CanvasRenderingContext2D, art: string[], x: number, y: number, pixel: number, colours: [first: string, second: string]) {
  const paths = { A: new Path2D(), B: new Path2D() }
  art.forEach((row, index) => {
    const top = y - (art.length - index) * pixel
    for (const [column, letter] of [...row].entries()) {
      if (letter === 'A' || letter === 'B') {
        // A little larger, so no line shows between two squares.
        paths[letter].rect(x + column * pixel, top, pixel + 0.5, pixel + 0.5)
      }
    }
  })
  pen.fillStyle = colours[0]
  pen.fill(paths.A)
  pen.fillStyle = colours[1]
  pen.fill(paths.B)
}
