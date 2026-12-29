const INLINE_LENGTH = 70
const MOST_NUMBERS = 8
const MOST_ENTRIES = 2

// JSON for reading: short things on one line, and long lists cut with a note of what is missing.
export function shortJson(value: unknown, indent = ''): string {
  const deeper = `${indent}  `
  if (Array.isArray(value)) {
    if (value.every(entry => typeof entry === 'number')) {
      const shown = value.slice(0, MOST_NUMBERS).join(', ')
      return value.length > MOST_NUMBERS ? `[${shown}, … ${value.length - MOST_NUMBERS} more]` : `[${shown}]`
    }
    const lines = value.slice(0, MOST_ENTRIES).map(entry => deeper + shortJson(entry, deeper))
    if (value.length > MOST_ENTRIES) {
      lines.push(`${deeper}… ${value.length - MOST_ENTRIES} more`)
    }
    return `[\n${lines.join(',\n')}\n${indent}]`
  }
  if (typeof value !== 'object' || value === null) {
    return JSON.stringify(value)
  }
  const entries = Object.entries(value)
  const isFlat = entries.every(([, entry]) => typeof entry !== 'object' || entry === null)
  const inline = `{ ${entries.map(([key, entry]) => `"${key}": ${JSON.stringify(entry)}`).join(', ')} }`
  if (isFlat && inline.length <= INLINE_LENGTH) {
    return inline
  }
  const lines = entries.map(([key, entry]) => `${deeper}"${key}": ${shortJson(entry, deeper)}`)
  return `{\n${lines.join(',\n')}\n${indent}}`
}
