// Everyone and everything on the stage.
import type { Canvas, Ink } from './canvas'

export const GROUND = 112
const d = (n: number) => (n * 8) / 3 // heights in dots of the small size, so its edges fall between dots

export type Pose = {
  /** Where the headband is in its wave, in radians. */
  beat: number
  /** Degrees of the drawn katana, or null while it is in its scabbard. */
  sword?: number | null
  crouch?: number
  /** How far the body rises while the feet stay down. */
  stretch?: number
  /** How far it is off the ground, feet and all. */
  lift?: number
  eyes?: 'open' | 'closed'
  /** Where it looks: ahead, or to the left or right of it. */
  gaze?: -1 | 0 | 1
  arms?: 'down' | 'sign' | 'throw'
  /** Which part of a cut the air still shows: 1 to 4, or 0. */
  arc?: number
  /** How far along the blade the light is, 0 to 1. */
  glint?: number
}

const HAND = { x: 113, y: 81 }
const BLADE = 66

export function ninja(c: Canvas, { beat, sword = -56, crouch = 0, stretch = 0, lift = 0, eyes = 'open', gaze = 0, arms = 'down', arc = 0, glint = 0 }: Pose): void {
  const step = c.snap(3) || 8 / 3
  const y = (crouch - stretch) * step - c.snap(lift) - 16 / 3 // the last part makes room for its legs
  const floor = GROUND - c.snap(lift)

  // headband ends, waving behind
  const ribbon = (from: number, length: number, phase: number, ink: Ink, under: Ink) => {
    let px = 44, py = from + y
    for (let i = 1; i <= 12; i++) {
      const nx = 44 - (length * i) / 12
      const ny = from + y + Math.sin(i * 0.62 - beat + phase) * Math.min(6, i * 0.9) + i * 0.25
      c.line(px, py + 1.6, nx, ny + 1.6, 5.5 - i * 0.2, under)
      c.line(px, py, nx, ny, 4.6 - i * 0.2, ink)
      px = nx; py = ny
    }
  }
  ribbon(58, 30, 1.4, 'redDark', 'redDark')
  ribbon(55, 40, 0, 'red', 'redDark')

  // the lacquered scabbard at its hip
  c.line(50, 92 + y, 12, 107 + y * 0.6, 6, 'lacquer')
  c.line(48, 90.6 + y, 14, 104 + y * 0.6, 1.8, 'lacquerLit')
  c.line(14, 106.2 + y * 0.6, 11, 107.4 + y * 0.6, 5, 'gold')
  c.line(40, 96 + y, 37, 97.2 + y, 7, 'gold')

  // arms and legs, in black tabi
  if (arms !== 'sign') {
    c.rect(32, d(28) + y, 42, d(32) + y, 'orange'); c.rect(32, d(31) + y, 42, d(33) + y, 'orangeDark')
    if (c.isFine) c.rect(34, d(28) + y, 36, d(33) + y, 'skin')
  }
  for (const x of [44, 56, 80, 92]) {
    c.rect(x, d(37) + y, x + 4, floor, 'orange'); c.rect(x + 4, d(37) + y, x + 8, floor, 'orangeDark'); c.rect(x, floor - 8 / 3, x + 8, floor, 'black')
  }
  c.rect(40, d(15) + y, 104, d(39) + y, 'orange')
  c.rect(40, d(23) + y, 42, d(39) + y, 'orangeLit'); c.rect(96, d(23) + y, 104, d(39) + y, 'orangeDark')
  c.rect(40, d(38) + y, 104, d(39) + y, 'orangeDark')

  // hood; its light is two dots in, so black always lies between it and the open air
  c.rect(40, d(15) + y, 104, d(20) + y, 'black')
  c.rect(40, d(15) + y, 44, d(16) + y, 'none'); c.rect(100, d(15) + y, 104, d(16) + y, 'none')
  c.rect(48, d(17) + y, 90, d(18) + y, 'cloth')
  if (c.isFine) { c.line(46, d(16.8) + y, 62, d(16) + y, 2, 'fold'); c.line(82, d(18.8) + y, 100, d(19.2) + y, 2, 'fold') }
  // headband with its gold plate
  c.rect(40, d(20) + y, 104, d(22) + y, 'red'); c.rect(40, d(22) + y, 104, d(23) + y, 'redDark')
  c.rect(60, d(20) + y, 84, d(21) + y, 'plate'); c.rect(60, d(21) + y, 84, d(22) + y, 'plateMid'); c.rect(60, d(22) + y, 84, d(23) + y, 'plateDark')
  // eyes under a hard stare
  c.rect(42, d(23) + y, 96, d(24) + y, 'orangeDark')
  if (eyes === 'closed') { c.rect(54, d(27) + y, 64, d(28) + y, 'eye'); c.rect(80, d(27) + y, 90, d(28) + y, 'eye') } else {
    c.rect(56, d(24) + y, 64, d(29) + y, 'eye'); c.rect(80, d(24) + y, 88, d(29) + y, 'eye')
    const look = gaze * 2 + (gaze > 0 ? 2 : 0) // the light in them, moved by whole dots
    c.rect(58 + look, d(26) + y, 60 + look, d(28) + y, 'white'); c.rect(82 + look, d(26) + y, 84 + look, d(28) + y, 'white')
  }
  c.line(48, d(23.2) + y, 67, d(25.4) + y, 4.6, 'black'); c.line(96, d(23.2) + y, 77, d(25.4) + y, 4.6, 'black')
  // mask, with the cloth pulled tight across it
  c.rect(40, d(29) + y, 104, d(34) + y, 'black')
  c.rect(44, d(29) + y, 88, d(30) + y, 'cloth')
  if (c.isFine) { c.line(46, d(32.8) + y, 70, d(31.2) + y, 2, 'fold'); c.line(76, d(31.2) + y, 100, d(32.8) + y, 2, 'fold') } else c.rect(64, d(32) + y, 98, d(33) + y, 'fold')
  // sash and its knot
  c.rect(40, d(35) + y, 104, d(36) + y, 'red'); c.rect(40, d(36) + y, 104, d(37) + y, 'redDark')
  c.line(50, d(36) + y, 45, d(38.6) + y, 5, 'redDark'); c.line(53, d(36) + y, 54, d(39) + y, 4.4, 'red')
  c.rect(46, d(34.5) + y, 58, d(37.5) + y, 'red'); c.rect(51, d(35.5) + y, 53, d(36.8) + y, 'redDark')

  if (arms === 'sign') {
    // two hands before the mask, fingers up
    c.rect(60, d(30) + y, 84, d(33) + y, 'orange'); c.rect(60, d(33) + y, 84, d(34) + y, 'orangeDark'); c.rect(71, d(31) + y, 73, d(34) + y, 'orangeDark')
    c.rect(68, d(26) + y, 72, d(30) + y, 'orangeLit'); c.rect(72, d(26) + y, 76, d(30) + y, 'orange')
  } else {
    const reach = arms === 'throw' ? 14 : 0
    c.rect(104, d(28) + y, 114 + reach, d(31) + y, 'orange'); c.rect(104, d(31) + y, 114 + reach, d(33) + y, 'orangeDark')
    if (c.isFine) c.rect(108 + reach, d(28) + y, 110 + reach, d(33) + y, 'skin')
  }

  const hand = { x: HAND.x, y: HAND.y + y }
  if (sword === null) {
    grip(c, 56, 95.5 + y, 0.97, -0.24, 12) // resting at the hip, clear of the face
    return
  }
  if (arc > 0) crescent(c, hand, arc)
  katana(c, hand, sword, glint)
}

/** A wrapped grip that starts at its guard and runs `length` along a direction. */
function grip(c: Canvas, x: number, y: number, dx: number, dy: number, length: number): void {
  for (let i = 1; i < length; i += 4) c.line(x + dx * i, y + dy * i, x + dx * (i + 3.4), y + dy * (i + 3.4), 5, Math.floor(i / 4) % 2 === 0 ? 'wrap' : 'skin')
  c.line(x + dx * (length + 1), y + dy * (length + 1), x + dx * (length + 2), y + dy * (length + 2), 5.4, 'goldDark')
  c.line(x + dy * 6, y - dx * 6, x - dy * 6, y + dx * 6, 3.6, 'gold')
}

/** A long wrapped grip, a round guard, and a slim blade that curves back to its tip. */
function katana(c: Canvas, hand: { x: number; y: number }, angle: number, glint: number): void {
  const rad = (angle * Math.PI) / 180
  const dx = Math.cos(rad), dy = Math.sin(rad)
  const at = (i: number, back: number): [number, number] => [hand.x + dx * i + dy * back, hand.y + dy * i - dx * back]
  const bow = (i: number) => 11 * ((i - 10) / (BLADE - 10)) ** 2
  for (let i = 10; i < BLADE; i += 4) c.line(...at(i, bow(i) + 1.5), ...at(i + 4, bow(i + 4) + (i > BLADE - 9 ? 0.8 : 1.5)), i > BLADE - 9 ? 1.9 : 3.4, 'spine')
  for (let i = 10; i < BLADE; i += 4) {
    const isTip = i > BLADE - 8
    const isLit = glint > 0 && Math.abs((i - 8) / (BLADE - 10) - glint) < 0.09
    c.line(...at(i, bow(i) - 0.6), ...at(i + 4, bow(i + 4) - 0.6), isLit && !isTip ? 4.4 : 3, isTip || isLit ? 'white' : 'edge')
  }
  grip(c, ...at(8, 0), -dx, -dy, 23)
}

/** The cut through the air: thickest where the blade is fastest. */
function crescent(c: Canvas, hand: { x: number; y: number }, arc: number): void {
  const end = arc === 1 ? -50 : arc === 2 ? 18 : 40
  const depthAt = (px: number, py: number) => {
    const dx = px - hand.x, dy = (py - hand.y) * 1.1
    const depth = 63 - Math.sqrt(dx * dx + dy * dy)
    if (depth < 0 || depth > 12) return -1
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI
    if (deg < -100 || deg > end) return -1
    const thick = Math.sin(((deg + 100) / (end + 100)) * Math.PI * 0.92 + 0.12) * (arc <= 2 ? 11 : arc === 3 ? 7 : 3.4)
    return depth <= thick ? depth / thick : -1
  }
  c.fill(60, 0, 176, 120, arc <= 3 ? 'air' : 'airFaint', (x, y) => depthAt(x, y) >= 0)
  if (arc <= 2) c.fill(60, 0, 176, 120, 'white', (x, y) => { const depth = depthAt(x, y); return depth >= 0 && depth < 0.5 })
}

export const shadow = (c: Canvas, x: number, width: number) => c.oval(x, GROUND + 1.5, width, 4, 'ground')

export type Foe = 'bug' | 'oni'

/** An enemy with its feet at the ground and its middle at `x`, facing left. */
export function foe(c: Canvas, kind: Foe, x: number, step: number): void {
  if (kind === 'bug') {
    for (const [i, leg] of [-9, 0, 9].entries()) c.line(x + leg, 100, x + leg + (step + i) % 2 * 4 - 3, GROUND, 2.6, 'bugDark')
    c.line(x - 12, 88, x - 20, 76, 2, 'bugDark'); c.line(x - 7, 86, x - 9, 73, 2, 'bugDark')
    c.oval(x - 20, 76, 2.4, 2.4, 'bugLit'); c.oval(x - 9, 73, 2.4, 2.4, 'bugLit')
    c.oval(x + 3, 96, 17, 12.5, 'bugDark'); c.oval(x + 2, 94, 15.5, 10.5, 'bug'); c.oval(x - 1, 89, 8, 3, 'bugLit')
    c.line(x + 3, 84, x + 6, 106, 2, 'bugDark'); c.oval(x + 11, 95, 2.6, 2.6, 'bugDark'); c.oval(x - 2, 100, 2.6, 2.6, 'bugDark')
    c.oval(x - 12, 94, 8, 8.5, 'bugDark')
    c.oval(x - 15, 92, 3.8, 4.4, 'white'); c.oval(x - 8, 92, 3.8, 4.4, 'white')
    c.rect(x - 18, 91, x - 15, 95, 'eye'); c.rect(x - 11, 91, x - 8, 95, 'eye')
    return
  }
  const bob = step % 2 === 0 ? 0 : 8 / 3
  c.rect(x - 11, 104, x - 4, GROUND, 'oniDark'); c.rect(x + 4, 104, x + 11, GROUND, 'oniDark')
  // a spiked club over its shoulder
  c.line(x + 14, 92 + bob, x + 22, 68 + bob, 6, 'club', 9); c.oval(x + 19, 74 + bob, 1.8, 1.8, 'skin'); c.oval(x + 23, 69 + bob, 1.8, 1.8, 'skin')
  c.rect(x - 14, 76 + bob, x + 14, 106, 'oni'); c.rect(x + 9, 76 + bob, x + 14, 106, 'oniDark'); c.rect(x - 14, 76 + bob, x - 12, 106, 'oniLit')
  c.line(x - 9, 77 + bob, x - 12, 66 + bob, 5.5, 'gold', 1.5); c.line(x + 7, 77 + bob, x + 10, 66 + bob, 5.5, 'gold', 1.5)
  c.rect(x - 10, 84 + bob, x - 4, 90 + bob, 'fireYellow'); c.rect(x + 1, 84 + bob, x + 7, 90 + bob, 'fireYellow')
  c.rect(x - 9, 86 + bob, x - 6, 90 + bob, 'eye'); c.rect(x + 2, 86 + bob, x + 5, 90 + bob, 'eye')
  c.line(x - 12, 81 + bob, x - 4, 84 + bob, 2.6, 'oniDark'); c.line(x + 9, 81 + bob, x + 1, 84 + bob, 2.6, 'oniDark')
  c.rect(x - 8, 94 + bob, x + 5, 98 + bob, 'eye'); c.rect(x - 7, 94 + bob, x - 5, 98 + bob, 'white'); c.rect(x + 2, 94 + bob, x + 4, 98 + bob, 'white')
  c.rect(x + 13, 88 + bob, x + 19, 95 + bob, 'oni')
}

/** A cloud that bursts out and thins away over 8 frames. */
export function smoke(c: Canvas, x: number, y: number, age: number, size: number): void {
  if (age < 0 || age > 7) return
  const grow = Math.min(1, 0.55 + age * 0.18)
  const thin = age < 3 ? 1 : 1 - (age - 2.4) / 5.4
  const puff = (ink: Ink, scale: number, up: number) => {
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9 + 0.4, far = k === 0 ? 0 : size * grow * (0.62 + (k % 3) * 0.12)
      const r = size * 0.44 * thin * scale * (1 + (k % 2) * 0.18)
      c.oval(x + Math.cos(a) * far, y + Math.sin(a) * far * 0.85 - up - age * 1.2, r, r, ink)
    }
  }
  puff('smokeDark', 1.12, -2); puff('smokeMid', 0.95, 0); puff('smoke', 0.66, 2.5)
}

/** A four-pointed throwing star. */
export function shuriken(c: Canvas, x: number, y: number, turn: number): void {
  for (let k = 0; k < 4; k++) {
    const a = turn + (k * Math.PI) / 2
    c.line(x, y, x + Math.cos(a) * 12, y + Math.sin(a) * 12, 8, k % 2 === 0 ? 'white' : 'edge', 1)
  }
  c.oval(x, y, 2.4, 2.4, 'eye')
}

/** Fire breathed from the mask, `length` long. */
export function flames(c: Canvas, x: number, y: number, length: number, beat: number): void {
  const tongue = (ink: Ink, scale: number, far: number) => {
    for (let i = 0; i <= 9; i++) {
      const t = i / 9
      if (t > far) break
      const r = (3 + 15 * t) * scale * (1 + 0.16 * Math.sin(beat * 3 + i * 2.1))
      c.oval(x + length * t, y + Math.sin(beat * 2 + i * 1.3) * 3.4 * t - 5 * t * t, r, r * 0.86, ink)
    }
  }
  tongue('fireRed', 1.12, 1); tongue('fireOrange', 0.88, 0.94); tongue('fireYellow', 0.6, 0.84); tongue('fireCore', 0.32, 0.62)
}

/** What is left where a ninja stood. */
export function log(c: Canvas, x: number): void {
  c.rect(x - 15, 58, x + 15, GROUND, 'bark'); c.rect(x + 7, 58, x + 15, GROUND, 'barkDark')
  for (const [dx, y0, y1] of [[-9, 70, 88], [-2, 78, 104], [4, 66, 80], [-11, 96, 108]] as const) c.rect(x + dx, y0, x + dx + 2, y1, 'barkDark')
  c.oval(x, 58, 15, 6, 'wood'); c.oval(x, 58, 10, 3.8, 'bark'); c.oval(x, 58, 7, 2.6, 'wood')
  c.line(x - 14, 76, x - 24, 68, 5, 'bark'); c.oval(x - 27, 64, 6, 4, 'leaf')
}

export function mark(c: Canvas, kind: '!' | '?', x: number, y: number): void {
  if (kind === '!') { c.rect(x - 4, y, x + 4, y + 8, 'gold'); c.rect(x - 2, y + 8, x + 2, y + 14, 'gold'); c.rect(x - 3, y + 19, x + 3, y + 24, 'gold'); return }
  c.rect(x - 6, y, x + 6, y + 4, 'gold'); c.rect(x + 2, y, x + 6, y + 10, 'gold'); c.rect(x - 2, y + 8, x + 4, y + 12, 'gold'); c.rect(x - 2, y + 15, x + 2, y + 19, 'gold')
}
