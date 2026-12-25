// Bright ink on the terminal's dark blue (the terminal's Samurai Ink scheme), torii red and gold.
export const C = {
  text: '#f2f4ff', soft: '#d5daf0', faint: '#b6bcd9', line: '#686f92', empty: '#454a63', base: '#1a1b26',
  torii: '#ff7f6b', gold: '#ffd98a', sakura: '#f5c2e7',
} as const

const STOPS = ['#c4604f', C.torii, '#ffab7a', C.gold]
const parse = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))

export function mix(from: string, to: string, t: number): string {
  const a = parse(from)
  const b = parse(to)
  return '#' + a.map((v, i) => Math.round(v + ((b[i] ?? v) - v) * t).toString(16).padStart(2, '0')).join('')
}

/** The color at `t` (0 to 1) of an ember: dark red, torii red, gold. */
export function gradient(t: number): string {
  const x = Math.max(0, Math.min(1, t)) * (STOPS.length - 1)
  const k = Math.min(Math.floor(x), STOPS.length - 2)
  return mix(STOPS[k] ?? C.torii, STOPS[k + 1] ?? C.gold, x - k)
}

