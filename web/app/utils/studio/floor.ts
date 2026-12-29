// The border between the drawing and the words. It is always made of my effort.
const HILLS = 20
const HOUSES = 27
const PARTS = 8
const FLAT = 0.4

export function highAt(effort: EffortPoint[], at: number): number {
  let before = effort[0]
  for (const point of effort) {
    if (point.at >= at && before !== undefined) {
      const width = point.at - before.at
      return width === 0 ? point.high : before.high + (point.high - before.high) * (at - before.at) / width
    }
    before = point
  }
  return before === undefined ? 0 : before.high
}

// The mean effort of each part, for hills and houses that are not too thin.
function meanEffort(effort: EffortPoint[], count: number): number[] {
  return Array.from({ length: count }, (_, index) => {
    let sum = 0
    for (let part = 0; part < PARTS; part++) {
      sum += highAt(effort, (index + (part + 0.5) / PARTS) / count)
    }
    return sum / PARTS
  })
}

export function floorEffort({ card, choices }: Drawing): EffortPoint[] {
  const isHidden = choices.hidden.includes('effort') || card.effort.length < 2
  if (choices.design === 'christmas') {
    const highs = isHidden ? Array.from({ length: HILLS }, (_, hill) => FLAT + Math.sin(hill * 0.7) * 0.2) : meanEffort(card.effort, HILLS)
    return highs.map((high, index) => ({ at: index / (HILLS - 1), high }))
  }
  if (choices.design === 'newYear') {
    const highs = isHidden ? Array.from({ length: HOUSES }, (_, house) => 0.25 + chance(house + 5) * 0.6) : meanEffort(card.effort, HOUSES)
    // Neighbours are never quite as high, like in a real city.
    const steps = highs.map((high, house) => 0.16 + high * 0.72 + chance(house + 3) * 0.12)
    return steps.flatMap((high, house) => [{ at: house / HOUSES, high }, { at: (house + 1) / HOUSES, high }])
  }
  return isHidden ? [{ at: 0, high: FLAT }, { at: 1, high: FLAT }] : card.effort
}

// How high the border is under the feet of the athlete.
export function groundAt(drawing: Drawing, half: number): number {
  const under = floorEffort(drawing).filter(point => Math.abs(point.at - 0.5) <= half)
  return Math.max(0, ...under.map(point => point.high))
}
