export type DesignName = 'split' | 'poster' | 'ring' | 'receipt' | 'contour' | 'bib' | 'columns' | 'instant' | 'neon' | 'map' | 'track' | 'ribbon' | 'sky' | 'music' | 'comic' | 'stamp' | 'flyover' | 'heat' | 'bloom' | 'gallery' | 'metro' | 'minimal' | 'dots' | 'ridges' | 'city' | 'terminal' | 'commits' | 'blueprint' | 'arcade' | 'snake' | 'treasure' | 'christmas' | 'newYear' | 'sticker'
export type StudioStyle = 'route' | 'graph' | 'minimal' | 'developer' | 'game' | 'thing' | 'festive'
export type StudioArt = 'route' | 'athlete' | 'columns' | 'days' | 'medals' | 'sports' | 'number' | 'rows' | 'ring' | 'tree' | 'digits' | 'lanes' | 'ribbon' | 'heat' | 'bloom' | 'metro' | 'curve' | 'dots' | 'ridges' | 'city' | 'bars' | 'squares' | 'commits' | 'plan' | 'level' | 'snake' | 'treasure' | 'none'
export type StudioEffect = 'none' | 'lights' | 'snow' | 'fireworks'
// How a route and the effort line are drawn.
export type StudioLine = 'plain' | 'glow' | 'tube' | 'lamps' | 'sparkler'

export interface StudioLook {
  colour: string
  tone: StudioTone
  effect: StudioEffect
  drawing: StudioArt
}

// One template. Everything that makes it different from the others is in its own file.
export interface StudioDesign {
  name: string
  style: StudioStyle
  // Until I change it.
  look: { colour: string, tone: StudioTone, effect: StudioEffect }
  // The best one is first. A run without a route gets the next one.
  drawings: StudioArt[]
  line: StudioLine
  hasEffort: boolean
  takesPhoto: boolean
  // Its words are on paper already, so no number changes in the video.
  isPrinted?: boolean
  // Fits every app when it is empty.
  size: PictureSize | null
  greeting: (card: StudioCard) => string
  // In the video. The seconds before it are for an opening.
  wayStarts: number
  // A body has to go at one speed, or else it looks wrong.
  isSteady?: boolean
  colours: (palette: Palette, tone: StudioTone, hasPhoto: boolean) => StudioColours
  layOut: (drawing: Drawing) => PictureLayout
  // Gives back how far a photo can still move.
  drawBackground: (drawing: Drawing, layout: PictureLayout) => Spot
  // How a part comes to its place in the video. It moves the pen before the part is drawn, and nothing at the end.
  enter: (drawing: Drawing, part: WidgetBox, layout: PictureLayout) => void
}

export const NO_ROOM: Spot = { x: 0, y: 0 }

// Asked for when needed, because the files of the designs also use this one.
export function designOf(name: DesignName): StudioDesign {
  const designs: Record<DesignName, StudioDesign> = {
    split: splitDesign,
    poster: posterDesign,
    ring: ringDesign,
    receipt: receiptDesign,
    contour: contourDesign,
    bib: bibDesign,
    columns: columnsDesign,
    instant: instantDesign,
    neon: neonDesign,
    map: mapDesign,
    track: trackDesign,
    ribbon: ribbonDesign,
    sky: skyDesign,
    music: musicDesign,
    comic: comicDesign,
    stamp: stampDesign,
    flyover: flyoverDesign,
    heat: heatDesign,
    bloom: bloomDesign,
    gallery: galleryDesign,
    metro: metroDesign,
    minimal: minimalDesign,
    dots: dotsDesign,
    ridges: ridgesDesign,
    city: cityDesign,
    terminal: terminalDesign,
    commits: commitsDesign,
    blueprint: blueprintDesign,
    arcade: arcadeDesign,
    snake: snakeDesign,
    treasure: treasureDesign,
    christmas: christmasDesign,
    newYear: newYearDesign,
    sticker: stickerDesign
  }
  return designs[name]
}

export function noGreeting(): string {
  return ''
}

function canDraw(card: StudioCard, art: StudioArt): boolean {
  switch (art) {
    case 'route':
    case 'ribbon':
    case 'heat':
    case 'bloom':
    case 'metro':
    case 'plan':
    case 'snake':
    case 'treasure':
      return card.routes.length > 0
    case 'columns':
    case 'lanes':
    case 'rows':
      return card.parts.length > 1
    case 'sports':
      return card.sports.length > 1
    case 'days':
    case 'medals':
    case 'number':
    case 'tree':
    case 'digits':
    case 'squares':
      return card.year !== null
    default:
      return true
  }
}

export function drawingsOf(card: StudioCard, name: DesignName): StudioArt[] {
  return designOf(name).drawings.filter(art => canDraw(card, art))
}

// Fewer petals are no flower, and more lines are no plan.
const LEAST_PETALS = 3
const MOST_METRO_LINES = 8

function fits(card: StudioCard, name: DesignName): boolean {
  switch (name) {
    case 'map':
    case 'flyover':
      return card.ways.length === 1
    case 'heat':
      return card.routes.length > 1 && nearRoutes(card.routes).routes.length > 1
    case 'bloom':
      return card.routes.length >= LEAST_PETALS
    case 'metro':
      return card.ways.length > 0 && card.ways.length <= MOST_METRO_LINES
    case 'ribbon':
    case 'blueprint':
    case 'snake':
    case 'treasure':
      return card.routes.length > 0
    // Without their own drawing, there is nothing left of these.
    case 'track':
    case 'receipt':
    case 'columns':
      return card.parts.length > 1
    default:
      return true
  }
}

// The best one for this card is first. Those that are made of routes come before the others.
export function designsFor(card: StudioCard): DesignName[] {
  const names: DesignName[] = [
    'flyover', 'heat', 'map', 'treasure', 'blueprint', 'snake', 'contour', 'gallery', 'bloom', 'metro', 'ribbon', 'arcade', 'ridges', 'city',
    'terminal', 'minimal', 'commits', 'dots', 'track', 'split', 'sky', 'music', 'comic', 'stamp', 'ring', 'bib', 'poster', 'receipt',
    'columns', 'instant', 'neon', 'christmas', 'newYear', 'sticker'
  ]
  return names.filter(name => fits(card, name))
}
