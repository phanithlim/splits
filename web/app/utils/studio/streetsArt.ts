export interface StreetsPlace {
  fit: RouteFit
  width: number
  height: number
}

// These templates lie on real streets. Their routes and streets must have the same place and scale.
export function streetsPlace(card: StudioCard, design: DesignName, size: PictureSize): StreetsPlace | undefined {
  const [way] = card.ways
  if (way === undefined) {
    return undefined
  }
  const { width, height } = size
  switch (design) {
    case 'map':
      return { fit: fitRoute(way.route, mapBox(size)), width, height }
    case 'heat':
      return { fit: fitRoute(nearRoutes(card.routes).corners, heatBox(size)), width, height }
    case 'flyover':
      return { fit: groundFit(way.route), ...GROUND_SIZE }
    default:
      return undefined
  }
}

export function hasStreets(design: DesignName): boolean {
  return design === 'map' || design === 'heat' || design === 'flyover'
}

export function drawStreets({ pen, size, streets, palette, look }: Drawing, strength: number) {
  if (streets === null) {
    return
  }
  const isDark = look.tone === 'dark'
  pen.save()
  pen.globalAlpha *= strength
  pen.globalCompositeOperation = isDark ? 'lighter' : 'multiply'
  pen.drawImage(tintStreets(streets, isDark ? palette.bright : palette.main, isDark), 0, 0, size.width, size.height)
  pen.restore()
}

// A video asks for the same picture in every frame.
const painted = new WeakMap<ImageBitmap, { look: string, picture: HTMLCanvasElement }>()

function paintOnce(streets: ImageBitmap, look: string, paint: (pen: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const known = painted.get(streets)
  if (known !== undefined && known.look === look) {
    return known.picture
  }
  const picture = document.createElement('canvas')
  picture.width = streets.width
  picture.height = streets.height
  const pen = picture.getContext('2d')
  if (pen !== null) {
    paint(pen)
  }
  painted.set(streets, { look, picture })
  return picture
}

// The streets are grey on black. By day they are dark on white.
function paintStreets(pen: CanvasRenderingContext2D, streets: ImageBitmap, colour: string, isDark: boolean) {
  pen.drawImage(streets, 0, 0)
  if (!isDark) {
    pen.globalCompositeOperation = 'difference'
    pen.fillStyle = WHITE
    pen.fillRect(0, 0, streets.width, streets.height)
  }
  pen.globalCompositeOperation = isDark ? 'multiply' : 'screen'
  pen.fillStyle = isDark ? colour : mix(colour, INK, 0.5)
  pen.fillRect(0, 0, streets.width, streets.height)
}

function tintStreets(streets: ImageBitmap, colour: string, isDark: boolean): HTMLCanvasElement {
  return paintOnce(streets, `${colour} ${isDark}`, pen => paintStreets(pen, streets, colour, isDark))
}

// The whole ground of a flight in one picture. Mixing colours of this size in each frame is slow.
export function groundPicture(streets: ImageBitmap, colour: string, isDark: boolean, behind: string): HTMLCanvasElement {
  return paintOnce(streets, `${colour} ${isDark} ${behind}`, (pen) => {
    paintStreets(pen, streets, colour, isDark)
    pen.globalCompositeOperation = isDark ? 'lighter' : 'multiply'
    pen.fillStyle = behind
    pen.fillRect(0, 0, streets.width, streets.height)
    pen.globalCompositeOperation = 'source-over'
    endSoftly(pen, behind)
  })
}

// The world is like a model on a round table.
export function endSoftly(pen: CanvasRenderingContext2D, behind: string) {
  const middle = GROUND / 2
  const haze = pen.createRadialGradient(middle, middle, GROUND / 3, middle, middle, GROUND * 0.493)
  haze.addColorStop(0, withAlpha(behind, 0))
  haze.addColorStop(1, behind)
  pen.fillStyle = haze
  pen.fillRect(0, 0, GROUND, GROUND)
}
