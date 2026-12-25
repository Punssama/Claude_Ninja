// Those who come when they are called, and what they bring. Units as in actors.ts: 176 by 120, 4 by 8 to a
// character of the small size.
import { GROUND } from './actors'
import type { Canvas, Ink } from './canvas'
import { HIGH, PETS, WIDE } from './pets'
import type { Pet, PetName } from './pets'
import { mirrored, over } from './sprite'

/** How high the big toad carries whoever stands on it. */
export const TOAD_BACK = 32

/** The big toad with its feet at the ground and its middle at `x`, looking right. `gulp`: 0 to 1, how full its cheeks are. */
export function bigToad(c: Canvas, x: number, gulp: number, isBlinking: boolean): void {
  const wide = 50 + gulp * 5
  for (const side of [-1, 1]) { c.oval(x + side * 40, GROUND - 5, 15, 7, 'toadDark'); c.oval(x + side * 42, GROUND - 2, 13, 3.4, 'toad') }
  c.oval(x, GROUND - 14, wide, 19, 'toadDark'); c.oval(x + 34, GROUND - 17, 23 + gulp * 5, 15, 'toadDark')
  c.oval(x, GROUND - 16, wide - 3, 17, 'toad'); c.oval(x + 34, GROUND - 18, 21 + gulp * 5, 14, 'toad')
  c.oval(x + 6, GROUND - 6, wide - 14, 9, 'toadLit')
  for (const [dx, dy, r] of [[-30, -24, 3.4], [-18, -30, 2.6], [-38, -14, 2.8]] as const) c.oval(x + dx, GROUND + dy, r, r, 'toadDark')
  // a red scarf, as everyone wears who is with the ninja
  c.line(x - 34, GROUND - 8, x + 34, GROUND - 8, 5, 'red')
  // its eyes stand up from its back, right of whoever stands there
  for (const left of [x + 32, x + 44]) {
    c.rect(left - 2, GROUND - 42.6, left + 10, GROUND - 30, 'toadDark')
    if (isBlinking) { c.rect(left, GROUND - 40, left + 8, GROUND - 32, 'toad'); c.rect(left, GROUND - 34.6, left + 8, GROUND - 32, 'toadDark') }
    else { c.rect(left, GROUND - 40, left + 8, GROUND - 32, 'plate'); c.rect(left + 4, GROUND - 40, left + 8, GROUND - 34.6, 'eye') }
  }
  c.line(x + 14, GROUND - 17, x + 54, GROUND - 17, 2.6, 'toadDark')
}

/** Its tongue, from the mouth of a toad at `x` out to `to`. */
export function tongue(c: Canvas, x: number, to: number): void {
  c.line(x + 40, GROUND - 17, to, GROUND - 14, 4.4, 'heart'); c.oval(to, GROUND - 14, 5, 4, 'heartLit')
}

/** The way of the water dragon: out of the ground behind the ninja, over its head, and down on its enemy. `t` is 0 to 1. */
const way = (t: number): [number, number] => [14 + 140 * t, GROUND + 4 - Math.sin(Math.min(1, t * 1.02) * Math.PI) ** 0.8 * 104]

/** A dragon of water with its head at `t` along the way. */
export function waterDragon(c: Canvas, t: number, beat: number): void {
  const length = 0.62
  const coil = (k: number): [number, number, number] => {
    const at = t - (k / 26) * length
    const [x, y] = way(at)
    return [x, y + Math.sin(beat * 1.4 + k * 0.8) * 2.6, at < 0 ? 0 : 9.5 * (1 - (k / 26) ** 1.6) + 1.6]
  }
  for (let k = 26; k >= 0; k--) { const [x, y, r] = coil(k); c.oval(x, y, r + 1.6, r + 1.6, 'auraFaint') }
  for (let k = 26; k >= 0; k--) { const [x, y, r] = coil(k); c.oval(x, y, r, r, 'aura') }
  for (let k = 26; k >= 1; k -= 2) { const [x, y, r] = coil(k); c.oval(x - r * 0.2, y - r * 0.45, r * 0.5, r * 0.4, 'air') }
  const [x, y] = way(t)
  const [ax, ay] = way(t + 0.03)
  const long = Math.hypot(ax - x, ay - y) || 1
  const dx = (ax - x) / long, dy = (ay - y) / long
  // the head: a long snout, two horns swept back, a whisker, and an eye of light
  c.line(x, y, x + dx * 17, y + dy * 17, 14, 'aura', 7); c.line(x, y, x + dx * 14, y + dy * 14, 6, 'air', 3)
  c.line(x - dx * 2, y - dy * 2, x - dx * 15 + dy * 9, y - dy * 15 - dx * 9, 3.4, 'white', 1)
  c.line(x - dx * 2, y - dy * 2, x - dx * 13 + dy * 15, y - dy * 13 - dx * 15, 3, 'white', 1)
  c.line(x + dx * 15, y + dy * 15, x + dx * 8 - dy * 12, y + dy * 8 + dx * 12, 1.6, 'air')
  c.oval(x + dx * 5 + dy * 4, y + dy * 5 - dx * 4, 2.6, 2.6, 'white'); c.oval(x + dx * 6 + dy * 4, y + dy * 6 - dx * 4, 1.3, 1.3, 'eye')
}

/** Water that bursts and rains down, 0 to 11 frames old. */
export function splash(c: Canvas, x: number, y: number, age: number): void {
  if (age < 0 || age > 11) return
  for (let k = 0; k < 16; k++) {
    const a = -Math.PI * (0.08 + (k / 15) * 0.84), far = 9 + age * (4.4 + (k % 4) * 1.1)
    const px = x + Math.cos(a) * far, py = y + Math.sin(a) * far * 1.15 + age * age * 0.9
    if (py < GROUND + 2) c.oval(px, py, 3.6 - age * 0.24, 3.9 - age * 0.24, k % 3 === 0 ? 'white' : k % 3 === 1 ? 'air' : 'aura')
  }
  if (age < 6) c.oval(x, GROUND, 18 + age * 5, 3.6 - age * 0.4, 'aura')
}

/** The full moon. */
export function moon(c: Canvas, x: number, y: number, r: number): void {
  c.oval(x, y, r, r, 'plateMid'); c.oval(x - 1.5, y - 1.5, r - 2.6, r - 2.6, 'plate')
  for (const [dx, dy, size] of [[-0.42, -0.3, 0.15], [0.3, 0.38, 0.2], [0.44, -0.36, 0.1], [-0.24, 0.5, 0.1]] as const) c.oval(x + dx * r, y + dy * r, size * r, size * r, 'plateMid')
}

/** An arrow with its head at (`x`, `y`), flying along `angle` in radians. */
export function arrow(c: Canvas, x: number, y: number, angle: number): void {
  const dx = Math.cos(angle), dy = Math.sin(angle)
  c.line(x - dx * 26, y - dy * 26, x - dx * 4, y - dy * 4, 2.2, 'wood')
  c.line(x - dx * 7, y - dy * 7, x, y, 6, 'edge', 0.8)
  c.line(x - dx * 27, y - dy * 27, x - dx * 20, y - dy * 20, 5.4, 'red', 2)
}

/** A bowl of noodles on its way to the mask: `up` is how high the chopsticks hold them, 0 to 1. */
export function noodles(c: Canvas, x: number, y: number, up: number, beat: number): void {
  if (up > 0) {
    const top = y - 2 - up * 19
    for (const [i, dx] of [-4, 0, 4].entries()) c.line(x + dx + Math.sin(beat + i) * 0.8, top, x + dx, y, 2, i === 1 ? 'plateMid' : 'plate')
    // two sticks from the right hand, held level and open like a beak
    c.line(x - 8, top + 1.4, x + 40, top - 4, 2.6, 'gold'); c.line(x - 8, top + 1.4, x + 40, top + 4, 2.6, 'goldDark')
  }
  c.oval(x, y + 2, 20, 5, 'plate')
  c.fill(x - 21, y + 2, x + 21, y + 19, 'red', (px, py) => ((px - x) / 21) ** 2 + ((py - y - 2) / 17) ** 2 <= 1)
  c.rect(x - 21, y + 1, x + 21, y + 4, 'redDark'); c.rect(x - 16, y + 7, x + 16, y + 9.5, 'skin'); c.rect(x - 8, y + 17, x + 8, y + 20, 'redDark')
  for (const [k, side] of [-1, 1].entries()) {
    const t = (beat / (Math.PI * 4) + k / 2) % 1
    c.oval(x + side * 17 + Math.sin(beat + k * 2) * 1.6, y - 4 - t * 13, 2.4 * (1 - t) + 0.6, 3 * (1 - t) + 0.6, t < 0.5 ? 'smoke' : 'smokeMid')
  }
}

const DOT = { wide: 2, high: 8 / 3 }
/** A companion on this bigger stage, dot for dot, with its left edge at `x` and `up` rows of dots above the ground. */
export function companion(c: Canvas, name: PetName, x: number, up: number, step: number, isLeft: boolean, mood: 'walk' | 'sit' | 'joy'): void {
  const pet = PETS[name] as Pet
  const blank = Array<string>(HIGH).fill('.'.repeat(WIDE))
  const side = (step % 2) as 0 | 1
  const stand = over(over(over(blank, pet.tails[side]), pet.body), mood === 'walk' ? pet.steps[side] : pet.legs)
  const art = mood === 'sit' ? over(blank, pet.sit[side]) : stand
  const rows = isLeft ? mirrored(art) : art
  const left = Math.round(x / 4) * 4, top = GROUND - (HIGH + up) * DOT.high
  rows.forEach((row, y) => [...row].forEach((letter, i) => {
    const ink: Ink | undefined = letter === 'E' || (letter === 'e' && mood !== 'joy') ? 'eye' : letter === 'e' ? pet.lid : pet.legend[letter]
    if (ink !== undefined) c.rect(left + i * DOT.wide, top + y * DOT.high, left + (i + 1) * DOT.wide, top + (y + 1) * DOT.high, ink)
  }))
}

const LOVE = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...']
/** A heart that rises, `age` 0 to 1. */
export function love(c: Canvas, x: number, y: number, age: number): void {
  const left = Math.round((x + Math.sin(age * 9) * 3) / DOT.wide) * DOT.wide, top = Math.round((y - age * 26) / DOT.high) * DOT.high
  LOVE.forEach((row, dy) => [...row].forEach((dot, dx) => {
    if (dot === '#') c.rect(left + (dx - 3) * DOT.wide, top + (dy - 3) * DOT.high, left + (dx - 2) * DOT.wide, top + (dy - 2) * DOT.high, 'heart')
  }))
}
