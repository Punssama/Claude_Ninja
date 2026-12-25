// What is outside the hall: a garden under the real hour of the day and the season, and what falls there.
import type { SeasonName } from '../../types'
import { dot, line, mixed, noise, oval, picture, rect, sprite } from './brush'
import type { Picture, Sprite } from './brush'

export type Hour = 'dawn' | 'day' | 'dusk' | 'night'
export const hourOf = (hours: number): Hour => (hours >= 5 && hours < 7 ? 'dawn' : hours >= 7 && hours < 17 ? 'day' : hours >= 17 && hours < 19 ? 'dusk' : 'night')

const SKY: Record<Hour, readonly number[]> = {
  dawn: [0x7288c9, 0x9aa4d8, 0xc9b4d6, 0xf2bfb8, 0xffd9b0],
  day: [0x5fb0e6, 0x7cc3ee, 0x9ad4f3, 0xbbe4f7, 0xd9f1f8],
  dusk: [0x3b3a78, 0x6a4a8f, 0xb05a86, 0xea7a62, 0xffb066],
  night: [0x0b1030, 0x111a42, 0x182553, 0x213163, 0x2c3f74],
}
/** How the light of the hour falls on what is outside: the share of a color laid over everything. */
const VEIL: Record<Hour, readonly [number, number]> = { dawn: [0xf0b8a8, 0.18], day: [0xffffff, 0], dusk: [0x6a3a6e, 0.35], night: [0x101a48, 0.62] }
export const LAND: Record<SeasonName, { ground: number; far: number; hill: number; leaves: readonly number[] }> = {
  sakura: { ground: 0x7fae5c, far: 0x8aa3c4, hill: 0x6d9a72, leaves: [0xf48fb8, 0xffb3d1, 0xffd9e8] },
  fireflies: { ground: 0x4f8f4a, far: 0x6f93b8, hill: 0x3f7d55, leaves: [0x2f7a3f, 0x4c9d4c, 0x7cc25e] },
  maple: { ground: 0xb58a4a, far: 0x93a0bd, hill: 0xa8703f, leaves: [0xc33a2c, 0xe8613a, 0xffa24f] },
  snow: { ground: 0xe4ecfa, far: 0x9fb2d4, hill: 0xb9c8e2, leaves: [0x8fa3c6, 0xdbe6f8, 0xffffff] },
}
const ORDER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] // which of 4 by 4 pixels turn first
/** Whether a pixel already has the next of two colors, `share` of the way between them. */
export const turned = (x: number, y: number, share: number): boolean => ((ORDER[(y & 3) * 4 + (x & 3)] as number) + 0.5) / 16 < share

/** The garden, `width` by `height`. */
export function garden(width: number, height: number, hour: Hour, season: SeasonName): Picture {
  const on = picture(width, height)
  const land = LAND[season], [veil, share] = VEIL[hour], at = (color: number) => mixed(color, veil, share)
  const horizon = Math.round(height * 0.72), sky = SKY[hour]
  for (let y = 0; y < horizon; y++) {
    const place = (y / horizon) * (sky.length - 1), step = Math.floor(place)
    rect(on, 0, y, width, 1, sky[step] as number)
    for (let x = 0; x < width; x++) if (turned(x, y, place - step)) dot(on, x, y, sky[step + 1] as number)
  }
  if (hour === 'night') {
    for (let i = 0; i < width / 4; i++) dot(on, Math.floor(noise(i, 1) * width), Math.floor(noise(i, 2) * horizon * 0.7), i % 3 === 0 ? 0xffffff : 0x9fb0e0)
    const x = Math.round(width * 0.72), y = Math.round(height * 0.24)
    oval(on, x, y, 8, 8, 0x3d4f86); oval(on, x, y, 6, 6, 0xfff2c4); oval(on, x - 2, y - 1, 1, 1, 0xe6d49a); oval(on, x + 2, y + 2, 1.4, 1, 0xe6d49a)
  } else {
    const x = Math.round(width * 0.74), y = hour === 'day' ? Math.round(height * 0.2) : horizon - 9
    oval(on, x, y, hour === 'day' ? 5 : 8, hour === 'day' ? 5 : 8, hour === 'day' ? 0xfff6d0 : hour === 'dusk' ? 0xff5a4a : 0xffe1a8)
  }
  // the mountain, white at its top
  const top = Math.round(height * 0.26), peak = Math.round(width * 0.36), slope = (horizon - top) * 1.35
  for (let y = top; y < horizon; y++) {
    const part = (y - top) / (horizon - top), half = Math.round(3 + slope * part ** 1.35)
    rect(on, peak - half, y, half * 2, 1, at(land.far))
    if (part < 0.42) for (let x = peak - half; x < peak + half; x++) if (part < 0.24 + noise(x >> 1, 3) * 0.18) dot(on, x, y, at(x < peak ? 0xffffff : 0xd8e2f4))
  }
  for (let x = 0; x < width; x++) {
    const hill = Math.round(horizon - 3 - Math.sin(x / 9 + 1) * 2 - Math.sin(x / 21) * 3)
    rect(on, x, hill, 1, horizon - hill, at(land.hill))
  }
  rect(on, 0, horizon, width, height - horizon, at(land.ground))
  for (let i = 0; i < width / 3; i++) rect(on, Math.floor(noise(i, 5) * width), horizon + 1 + Math.floor(noise(i, 6) * (height - horizon)), 3, 1, at(mixed(land.ground, i % 2 === 0 ? 0xffffff : 0x000000, 0.14)))
  // a path of stones up to the gate
  const gate = Math.round(width * 0.7), red = at(0xd8402f), redDark = at(0x9c2a22)
  for (let i = 0; i < 4; i++) oval(on, gate - 2 + (i % 2) * 3, horizon + 2 + i * 3.4, 3 + i * 0.5, 1, at(0x9aa0aa))
  rect(on, gate - 9, horizon - 13, 19, 2, redDark); rect(on, gate - 10, horizon - 14, 21, 1, at(0x2b2230)); rect(on, gate - 7, horizon - 9, 15, 1, red)
  rect(on, gate - 6, horizon - 11, 2, 13, red); rect(on, gate + 5, horizon - 11, 2, 13, redDark)
  // a tree that reaches in from the side
  const bark = at(0x4a3024)
  line(on, 0, Math.round(height * 0.55), 7, Math.round(height * 0.28), bark, 3); line(on, 6, Math.round(height * 0.3), 20, Math.round(height * 0.16), bark, 2); line(on, 5, Math.round(height * 0.34), 0, Math.round(height * 0.12), bark, 2)
  const clumps: [number, number, number][] = [[3, 0.1, 7], [13, 0.07, 6], [22, 0.15, 6], [9, 0.2, 5], [28, 0.09, 4]]
  clumps.forEach(([x, y, r], i) => {
    const cy = Math.round(height * y)
    oval(on, x, cy + 1, r, r * 0.62, at(land.leaves[0] as number)); oval(on, x - 1, cy - 1, r * 0.8, r * 0.45, at(land.leaves[1] as number))
    for (let k = 0; k < r; k++) dot(on, Math.round(x + (noise(i, k) - 0.5) * r * 1.6), Math.round(cy + (noise(k, i) - 0.6) * r), at(land.leaves[2] as number))
  })
  // a stone lantern, lit when it is dark
  const lamp = Math.round(width * 0.46), foot = horizon + Math.round((height - horizon) * 0.55), stone = at(0x8b909c), isLit = hour === 'night' || hour === 'dusk'
  rect(on, lamp - 1, foot - 6, 3, 6, stone); rect(on, lamp - 3, foot - 1, 7, 2, stone); rect(on, lamp - 3, foot - 11, 7, 5, stone); rect(on, lamp - 1, foot - 10, 3, 3, isLit ? 0xffd27a : at(0x4b5060)); rect(on, lamp - 5, foot - 12, 11, 1, stone); rect(on, lamp - 3, foot - 13, 7, 1, season === 'snow' ? at(0xffffff) : stone)
  if (isLit) { dot(on, lamp - 5, foot - 8, 0x8a6b4a); dot(on, lamp + 5, foot - 8, 0x8a6b4a) }
  return on
}

/** Pictures of a loop of what is in the air. */
const FALLS = 16
const MOTES: Record<SeasonName, { inks: readonly number[]; speed: readonly number[]; sway: number; every: number }> = {
  sakura: { inks: [0xffb7d5, 0xff9ac4, 0xffe3ee], speed: [1, 1, 2], sway: 3, every: 130 },
  fireflies: { inks: [0xf4ff9a, 0xb9e04c, 0x6f8f34], speed: [0], sway: 4, every: 260 },
  maple: { inks: [0xff8a4c, 0xe8504f, 0xffc05c], speed: [1, 1, 2], sway: 4, every: 170 },
  snow: { inks: [0xffffff, 0xdfe9ff, 0xb9c6e6], speed: [1, 2, 1], sway: 2, every: 70 },
}
/** What falls outside, as a loop of pictures that ends where it began; `thin` times as sparse under a wide sky. */
export function falling(width: number, height: number, season: SeasonName, thin = 1): Sprite[] {
  const { inks, speed, sway, every } = MOTES[season], count = Math.max(4, Math.round((width * height) / (every * thin)))
  return Array.from({ length: FALLS }, (_, f) => {
    const on = picture(width, height), turn = (f / FALLS) * Math.PI * 2
    for (let i = 0; i < count; i++) {
      const pace = speed[i % speed.length] as number, phase = noise(i, 7) * 6.28
      const x = noise(i, 8) * width + Math.sin(turn + phase) * sway
      const y = pace === 0 ? height * (0.45 + noise(i, 9) * 0.5) + Math.cos(turn + phase) * 2 : (noise(i, 9) * height + (f / FALLS) * height * pace) % height
      if (pace === 0 && Math.sin(turn * 2 + phase) < -0.3) continue // a firefly goes dark
      const color = inks[i % inks.length] as number
      dot(on, Math.round(x), Math.round(y), color)
      if (season === 'sakura' || season === 'maple' || i % 4 === 0) dot(on, Math.round(x) + 1, Math.round(y) + (f % 4 < 2 ? 0 : 1), color)
    }
    return sprite(on)
  })
}
