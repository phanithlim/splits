// Help for the drawings that show my kilometres, days or months as a graph.

// The one that stands out, or -1 when no part is better than the others.
export function bestPart(parts: StudioPart[]): number {
  const highs = parts.map(part => part.high)
  const most = Math.max(...highs)
  return parts.length > 2 && highs.some(high => high < most) ? highs.indexOf(most) : -1
}

// A training without parts still has its effort, cut into so many equal ones.
export function levelsOf({ parts, effort }: StudioCard, count: number): StudioPart[] {
  if (parts.length > 1) {
    return parts
  }
  return Array.from({ length: count }, () => ({ name: '', short: '', value: '' }))
    .map((part, index) => ({ ...part, high: highAt(effort, (index + 0.5) / count) }))
}

// A soft line that goes exactly through the middle of each part.
export function curveAt(highs: number[], at: number): number {
  const place = Math.min(highs.length - 1, Math.max(0, at * highs.length - 0.5))
  const index = Math.floor(place)
  const before = Number(highs[index])
  const after = highs[index + 1]
  if (after === undefined) {
    return before
  }
  return before + (after - before) * (1 - Math.cos((place - index) * Math.PI)) / 2
}

// 12.3 without its km, where there is no room for it.
export function withoutUnit(value: string): string {
  return value.replace(/\s.*$/, '')
}
