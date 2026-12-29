const MISSING = '—'
// Keeps a number and its unit on one line.
const SPACE = '\u00A0'

export function formatDateTime(value: string): string {
  return new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

// 05:30, from 2026-12-29T05:30:00+07:00. The server already sends the time of my own zone.
export function formatTimeOfDay(value: string): string {
  return value.slice(11, 16)
}

// Dates come as 2026-12-29 and are already local, so nothing is shifted.
export function formatDate(date: string, options: Intl.DateTimeFormatOptions): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' })
}

export function addDays(date: string, days: number): string {
  const moved = new Date(`${date}T00:00:00Z`)
  moved.setUTCDate(moved.getUTCDate() + days)
  return moved.toISOString().slice(0, 10)
}

// August 2026, from 2026-08.
export function monthName(month: string): string {
  return formatDate(`${month}-01`, { month: 'long', year: 'numeric' })
}

// The first day of a month in the same year.
export function monthStart(date: string, month: number): string {
  return `${date.slice(0, 4)}-${String(month).padStart(2, '0')}-01`
}

export function formatAgo(value: string): string {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60_000)
  if (minutes < 1) {
    return 'just now'
  }
  if (minutes < 60) {
    return `${minutes} min ago`
  }
  if (minutes < 48 * 60) {
    return `${Math.floor(minutes / 60)} h ago`
  }
  return `${Math.floor(minutes / 60 / 24)} days ago`
}

export function formatKm(metres: number | null, decimals = 1): string {
  if (metres === null) {
    return MISSING
  }
  const km = metres / 1000
  return `${km.toLocaleString('en-GB', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${SPACE}km`
}

// 5 h 10 min or 2 h, for sentences and labels.
export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) {
    return `${minutes}${SPACE}min`
  }
  const hours = `${Math.floor(minutes / 60)}${SPACE}h`
  const rest = minutes % 60
  if (rest === 0) {
    return hours
  }
  return `${hours}${SPACE}${rest}${SPACE}min`
}

// 1:02:03 or 31:49, for tables.
export function formatClock(seconds: number | null): string {
  if (seconds === null) {
    return MISSING
  }
  const rest = String(seconds % 60).padStart(2, '0')
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) {
    return `${minutes}:${rest}`
  }
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}:${rest}`
}

export function plural(count: number, noun: string): string {
  return count === 1 ? `1 ${noun}` : `${count} ${noun}s`
}

export function formatPace(secondsPerKm: number | null): string {
  if (secondsPerKm === null) {
    return MISSING
  }
  return `${formatClock(secondsPerKm)}${SPACE}/km`
}

export function formatNumber(value: number | null, unit = ''): string {
  if (value === null) {
    return MISSING
  }
  if (unit === '') {
    return value.toLocaleString('en-GB')
  }
  return `${value.toLocaleString('en-GB')}${SPACE}${unit}`
}
