// The things the ninjas train and work with, and all that flies about: each picture drawn once and kept.
import { dot, edged, letters, line, mixed, oval, picture, rect, ring, sprite } from './brush'
import type { Legend, Picture, Sprite } from './brush'

const EDGE = 0x140d10
const WOOD = { deep: 0x3a2118, dark: 0x52301f, base: 0x7a4e30, lit: 0x9c6a42, glow: 0xc08f5c }
const PAPER = 0xf6eed8, PAPER_SHADE = 0xd9cba6, INK = 0x1c1620, RED = 0xd23a48, GOLD = 0xffd166

const kept = new Map<string, Sprite>()
function once(name: string, width: number, height: number, draw: (on: Picture) => void, edge: number | null = EDGE): Sprite {
  const known = kept.get(name)
  if (known) return known
  const on = picture(width, height)
  draw(on)
  const made = sprite(edge === null ? on : edged(on, edge))
  kept.set(name, made)
  return made
}
/** Something in the hall: a picture, where its upper left corner goes, and the line it stands on. */
export type Item = { sprite: Sprite; x: number; y: number; z: number }
/** Put with its middle at `x` and its lower edge at `y`; what stands further down is nearer. */
export const standing = (sprite: Sprite, x: number, y: number, z = y): Item => ({ sprite, x: Math.round(x - sprite.width / 2), y: Math.round(y - sprite.height), z })
/** A bubble is before everything, so that nothing hides what somebody says. */
export const said = (sprite: Sprite, x: number, y: number): Item => standing(sprite, x, y, 9999)
export const floating = (sprite: Sprite, x: number, y: number, z: number): Item => ({ sprite, x: Math.round(x - sprite.width / 2), y: Math.round(y - sprite.height / 2), z })

export const shadow = (wide: number): Sprite => once(`shadow${wide}`, wide, Math.max(3, Math.round(wide / 5)), on => {
  for (let y = 0; y < on.height; y++) for (let x = 0; x < wide; x++) if (((x - wide / 2 + 0.5) / (wide / 2)) ** 2 + ((y - on.height / 2 + 0.5) / (on.height / 2)) ** 2 < 1 && (x + y) % 2 === 0) dot(on, x, y, 0x3c3526)
}, null)

export const cushion = (): Sprite => once('cushion', 30, 9, on => {
  rect(on, 2, 0, 26, 8, 0x6b3fa0); rect(on, 1, 1, 28, 6, 0x6b3fa0); rect(on, 2, 0, 26, 1, 0x9a6fd0); rect(on, 1, 6, 28, 2, 0x4a2a75); rect(on, 4, 2, 22, 1, 0x7f52b8)
  for (const x of [0, 28]) for (const y of [0, 7]) rect(on, x, y, 2, 2, GOLD)
})

/** A low desk; what lies on it is seen from above. */
export const desk = (on: 'scroll' | 'book' | 'paper' | 'sealed', frame = 0): Sprite => once(`desk/${on}/${frame}`, 42, 22, to => {
  rect(to, 0, 6, 42, 9, WOOD.lit); rect(to, 0, 6, 42, 1, WOOD.glow); rect(to, 0, 15, 42, 3, WOOD.dark); rect(to, 0, 15, 42, 1, WOOD.base); rect(to, 2, 18, 4, 4, WOOD.dark); rect(to, 36, 18, 4, 4, WOOD.dark)
  for (const x of [9, 24]) rect(to, x, 9, 7, 1, WOOD.base)
  if (on === 'scroll') {
    rect(to, 11, 6, 20, 7, PAPER); rect(to, 11, 12, 20, 1, PAPER_SHADE); rect(to, 9, 5, 3, 9, WOOD.glow); rect(to, 30, 5, 3, 9, WOOD.glow); rect(to, 9, 5, 3, 1, 0x3a2118); rect(to, 30, 5, 3, 1, 0x3a2118)
    for (let i = 0; i < 6; i++) rect(to, 13 + i * 3, 7, 1, i === frame % 6 ? 5 : 3 + ((i * 2) % 3), i === frame % 6 ? RED : INK)
  } else if (on === 'book') {
    rect(to, 12, 6, 9, 7, PAPER); rect(to, 21, 6, 9, 7, 0xe9dcc0); rect(to, 20, 5, 2, 8, 0x7a2f38); for (let i = 0; i < 3; i++) { rect(to, 14, 7 + i * 2, 5, 1, INK); rect(to, 23, 7 + i * 2, 5 - i, 1, INK) }
    if (frame % 6 === 5) { rect(to, 19, 2, 5, 9, PAPER); rect(to, 23, 2, 1, 9, PAPER_SHADE) }
  } else {
    rect(to, 10, 6, 22, 8, PAPER); rect(to, 10, 13, 22, 1, PAPER_SHADE); for (let i = 0; i < 3; i++) rect(to, 12, 7 + i * 2, 9 - i * 2, 1, INK)
    if (on === 'sealed') { rect(to, 24, 7, 6, 6, RED); rect(to, 25, 8, 4, 1, PAPER); rect(to, 25, 10, 1, 2, PAPER); rect(to, 28, 10, 1, 2, PAPER); rect(to, 26, 11, 2, 1, PAPER) }
  }
  // books on one side, a candle on the other
  rect(to, 1, 5, 7, 3, 0x2f5d8c); rect(to, 1, 2, 7, 3, 0x8a3040); rect(to, 2, 0, 6, 2, 0x47663f); rect(to, 1, 6, 1, 1, PAPER); rect(to, 7, 3, 1, 1, PAPER)
  rect(to, 36, 4, 3, 5, PAPER); rect(to, 35, 8, 5, 2, GOLD)
  const flame = frame % 3
  rect(to, 37, 1 + (flame === 1 ? 1 : 0), 1, flame === 1 ? 2 : 3, 0xffa53a); dot(to, 36 + (flame === 2 ? 2 : 0), 2, 0xffd98a); dot(to, 37, 3, 0xfff3c4)
})

/** The bamboo to cut: `cut` 0 is whole, 1 to 5 its upper part slides off and falls, 6 only the stump, 7 to 9 it grows again. */
export const bamboo = (cut = 0): Sprite => once(`bamboo${cut}`, 34, 44, on => {
  const stalk = (x: number, y: number, wide: number, high: number) => {
    rect(on, x, y, wide, high, 0x6cbf62); rect(on, x + 1, y, 1, high, 0xc4f0a8); rect(on, x + wide - 2, y, 2, high, 0x3f8f55)
    for (let r = y + 4; r < y + high - 1; r += 8) { rect(on, x, r, wide, 1, 0x2f6b43); rect(on, x, r + 1, wide, 1, 0x9adf86) }
  }
  const x = 13, foot = 40, whole = 34
  const high = cut === 0 ? whole : cut <= 6 ? 13 : [18, 24, 30][cut - 7] as number
  stalk(x, foot - high, 8, high)
  if (cut > 0 && cut < 7) { for (let i = 0; i < 8; i++) { rect(on, x + i, foot - high - 4 + (i >> 1), 1, 4 - (i >> 1), 0x6cbf62); dot(on, x + i, foot - high - 4 + (i >> 1), 0xeaf7c8) } }
  if (cut > 0 && cut < 6) { const t = cut - 1; stalk(x + 1 + t * 3, foot - 38 + t * t * 2, 8, 17 - (t > 2 ? 4 : 0)) }
  if (cut === 0 || cut > 8) { for (const [lx, ly, way] of [[21, 9, 1], [12, 14, -1], [21, 21, 1]] as const) if (ly > foot - high) { rect(on, way > 0 ? lx : lx - 4, ly, 5, 1, 0x4c9d4c); rect(on, way > 0 ? lx + 2 : lx - 6, ly + 1, 5, 1, 0x6cbf62) } }
  rect(on, 8, foot - 1, 18, 5, WOOD.base); rect(on, 8, foot - 1, 18, 1, WOOD.glow); rect(on, 8, foot + 3, 18, 1, WOOD.deep); rect(on, 6, foot + 1, 2, 3, WOOD.dark); rect(on, 26, foot + 1, 2, 3, WOOD.dark)
})

/** The circle of seals on the floor; `glow` 0 to 3. */
export const circle = (glow: number): Sprite => once(`circle${glow}`, 54, 22, on => {
  const ink = [0x5b5638, 0x3f7fa8, 0x6cc4f0, 0xd6f4ff][glow] as number, faint = [0x7c774f, 0x4a7f8f, 0x4aa0cf, 0x8fd8f5][glow] as number
  ring(on, 26, 10, 26, 10, ink); ring(on, 26, 10, 25, 9.4, ink); ring(on, 26, 10, 19, 7, faint); ring(on, 26, 10, 9, 3.4, faint)
  const at = (i: number, r: number): [number, number] => { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; return [Math.round(26 + Math.cos(a) * r), Math.round(10 + Math.sin(a) * r * 0.37)] }
  for (let i = 0; i < 5; i++) line(on, ...at(i, 19), ...at(i + 2, 19), faint)
  for (let i = 0; i < 10; i++) { const [x, y] = at(i / 2, 22.5); rect(on, x - 1, y, 2, 1, ink) }
}, null)
/** Lightning out of the circle, never twice the same way. */
export const bolts = (frame: number): Sprite => once(`bolts${frame % 4}`, 58, 40, on => {
  for (let k = 0; k < 4; k++) {
    let x = 8 + k * 14, y = 38 - (k % 2) * 4
    const reach = 4 + ((frame * 2 + k * 3) % 4)
    for (let i = 0; i < reach; i++) {
      const nx = x + (i % 2 === 0 ? 1 : -1) * (2 + ((i * 3 + k + frame) % 3)) + (k < 2 ? -1 : 1), ny = y - 3 - ((i + k + frame) % 3)
      line(on, x, y, nx, ny, 0x7cc4f0, 2); line(on, x, y, nx, ny, 0xffffff)
      x = nx; y = ny
    }
  }
}, null)

/** A round target on its stand, with `stars` in it. */
export const target = (stars: number, shake = 0): Sprite => once(`target${stars}/${shake}`, 30, 36, on => {
  line(on, 9, 22, 5, 35, WOOD.dark, 2); line(on, 20, 22, 24, 35, WOOD.dark, 2); rect(on, 14, 24, 2, 9, WOOD.base)
  const x = 14 + shake
  oval(on, x, 13, 13, 13, WOOD.glow); oval(on, x, 13, 11, 11, PAPER); oval(on, x, 13, 8.5, 8.5, RED); oval(on, x, 13, 6, 6, PAPER); oval(on, x, 13, 3, 3, RED)
  const star = (sx: number, sy: number) => { rect(on, sx - 2, sy, 5, 1, 0x363b55); rect(on, sx, sy - 2, 1, 5, 0x363b55); dot(on, sx, sy, 0xd8dbe6) }
  if (stars > 0) star(x, 13); if (stars > 1) star(x - 5, 9); if (stars > 2) star(x + 6, 16)
})
/** A throwing star on its way. */
export const star = (frame: number): Sprite => once(`star${frame % 2}`, 7, 7, on => {
  if (frame % 2 === 0) { rect(on, 0, 3, 7, 1, 0xe6ecfc); rect(on, 3, 0, 1, 7, 0xe6ecfc); rect(on, 2, 2, 3, 3, 0x8d96b8) } else { for (let i = 0; i < 7; i++) { dot(on, i, i, 0xe6ecfc); dot(on, 6 - i, i, 0xe6ecfc) } rect(on, 2, 2, 3, 3, 0x8d96b8) }
  dot(on, 3, 3, 0x363b55)
})

/** The wooden man to train on; `hit` tilts it. */
export const dummy = (hit = 0): Sprite => once(`dummy${hit}`, 30, 38, on => {
  const x = 11 + hit
  rect(on, x, 1, 8, 34, WOOD.base); rect(on, x + 1, 1, 2, 34, WOOD.glow); rect(on, x + 6, 1, 2, 34, WOOD.dark); oval(on, x + 3.5, 1, 4, 1.5, WOOD.glow)
  for (const [y, way] of [[8, -1], [12, 1], [20, -1]] as const) { rect(on, way < 0 ? x - 9 : x + 7, y, 10, 3, WOOD.lit); rect(on, way < 0 ? x - 9 : x + 7, y, 10, 1, WOOD.glow); rect(on, way < 0 ? x - 9 : x + 15, y, 2, 3, WOOD.glow) }
  rect(on, x, 16, 8, 2, RED); rect(on, x, 26, 8, 2, 0x8a6b3f); rect(on, 4, 33, 22, 5, WOOD.dark); rect(on, 4, 33, 22, 1, WOOD.lit)
})

/** A long scroll on the floor, rolled up from one end: `far` 0 is open, 6 is rolled up. */
export const longScroll = (far: number): Sprite => once(`long${far}`, 74, 18, on => {
  const end = 66 - far * 9
  rect(on, 4, 4, end, 11, PAPER); rect(on, 4, 14, end, 1, PAPER_SHADE); rect(on, 1, 2, 4, 15, WOOD.lit); rect(on, 1, 2, 1, 15, WOOD.glow)
  for (let x = 9; x < end - 4; x += 5) { rect(on, x, 6, 1, 7, INK); rect(on, x - 1, 7, 3, 1, INK); if (x % 2 === 0) rect(on, x - 1, 11, 3, 1, INK) }
  rect(on, end, 1, 4 + far, 16, PAPER); rect(on, end + 3 + far, 1, 2, 16, PAPER_SHADE); rect(on, end, 0, 4 + far, 1, WOOD.lit); rect(on, end, 17, 4 + far, 1, WOOD.lit); if (far > 3) rect(on, end + 2, 1, 3, 16, RED)
})

/** A drawer pulled out of the cabinet, with papers in it. */
export const drawer = (): Sprite => once('drawer', 11, 11, on => {
  rect(on, 0, 0, 11, 4, 0x1c100c); rect(on, 2, 0, 7, 3, PAPER); rect(on, 4, 0, 1, 3, PAPER_SHADE); rect(on, 0, 4, 11, 7, WOOD.lit); rect(on, 0, 4, 11, 1, WOOD.glow); rect(on, 3, 6, 4, 2, PAPER); rect(on, 5, 9, 2, 1, GOLD)
})
export const sheetOfPaper = (frame: number): Sprite => once(`sheet${frame % 3}`, 8, 7, on => {
  if (frame % 3 === 0) { rect(on, 1, 0, 6, 7, PAPER); rect(on, 2, 2, 4, 1, INK); rect(on, 2, 4, 3, 1, INK) } else if (frame % 3 === 1) { rect(on, 0, 2, 8, 4, PAPER); rect(on, 2, 3, 4, 1, INK) } else { rect(on, 0, 1, 7, 5, PAPER); rect(on, 1, 3, 4, 1, INK); dot(on, 7, 0, PAPER) }
})

/** The big seal for a commit. */
export const seal = (): Sprite => once('seal', 9, 13, on => { rect(on, 2, 0, 5, 5, WOOD.lit); rect(on, 2, 0, 5, 1, WOOD.glow); rect(on, 3, 5, 3, 2, WOOD.dark); rect(on, 0, 7, 9, 4, WOOD.lit); rect(on, 0, 7, 9, 1, WOOD.glow); rect(on, 0, 11, 9, 2, RED) })

/** A folded crane; smaller the farther it is. */
export const crane = (size: 0 | 1 | 2, isUp: boolean, isBack: boolean): Sprite => once(`crane${size}${isUp}${isBack}`, 18, 12, on => {
  const art = size === 0 ? (isUp ? ['....ww......', '....www.....', '...wwww...w.', '...wwwww.ww.', 'ww.wwwwwww..', '.wwwwwwww...', '...sssss....'] : ['...........w', 'ww.......ww.', '.wwwwwwwww..', '..wwwwwww...', '..ssssss....', '...sss......', '...ss.......'])
    : size === 1 ? (isUp ? ['..ww....', '..www..w', 'w.wwwww.', '.wwwww..'] : ['.......w', 'w.wwwww.', '.wwwww..', '..ss....']) : (isUp ? ['.w.w', 'www.'] : ['w..w', '.ww.'])
  const c: Legend = { w: 0xffffff, s: 0xb9c6e6 }
  letters(on, isBack ? art.map(row => [...row].reverse().join('')) : art, 2, 2, c)
}, size === 2 ? null : 0x3a4468)

export const PUFFS = 5
/** A cloud of smoke, `age` 0 to 4. */
export const puff = (age: number, isBlue = false): Sprite => once(`puff${age}${isBlue}`, 38, 30, on => {
  const far = 5 + age * 2.4, r = [8, 7.5, 6, 4, 2.2][age] as number, light = isBlue ? 0xc9ccff : 0xf2f4fb, shade = isBlue ? 0x9094dd : 0xc3c9dc
  for (const [dy, color] of [[1.5, shade], [0, light]] as const) for (let k = 0; k < 7; k++) { const a = k * 0.9 + 0.3; oval(on, 19 + Math.cos(a) * far, 16 + Math.sin(a) * far * 0.6 - age * 0.8 + dy, r, r * 0.8, k % 3 === 0 ? mixed(color, shade, 0.5) : color) }
  if (age < 3) oval(on, 19, 15 - age, r * 1.2, r, light)
}, null)

/** The air a blade leaves behind, `age` 0 to 2. */
export const slash = (age: number): Sprite => once(`slash${age}`, 36, 32, on => {
  for (let i = 0; i <= 40; i++) {
    const a = -1.5 + (i / 40) * 2.1, thick = Math.max(0, Math.sin((i / 40) * Math.PI) * (4 - age * 1.4))
    for (let k = 0; k < thick; k++) dot(on, Math.round(10 + Math.cos(a) * (22 - k)), Math.round(22 + Math.sin(a) * (20 - k)), k < 1 ? 0xffffff : age === 0 ? 0xdff4ff : 0x8fd8f5)
  }
}, null)
export const spark = (frame: number, color = GOLD): Sprite => once(`spark${frame % 3}/${color}`, 19, 19, on => {
  const near = 3 + (frame % 3) * 2, far = near + 3 - (frame % 3 === 2 ? 1 : 0)
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + 0.2; line(on, Math.round(9 + Math.cos(a) * near), Math.round(9 + Math.sin(a) * near), Math.round(9 + Math.cos(a) * far), Math.round(9 + Math.sin(a) * far), k % 2 === 0 ? 0xffffff : color) }
}, null)
/** What rises from somebody deep in thought. */
export const aura = (frame: number): Sprite => once(`aura${frame % 8}`, 44, 34, on => {
  for (let k = 0; k < 9; k++) { const t = ((frame % 8) / 8 + k * 0.37) % 1, x = 4 + ((k * 17) % 37), y = Math.round(32 - t * 30); if (x < 12 || x > 31 || t > 0.75) rect(on, x, y, t < 0.5 ? 2 : 1, t < 0.6 ? 3 : 2, t < 0.35 ? 0xe6faff : t < 0.7 ? 0x8fd8f5 : 0x5aa0d0) }
}, null)
export const steam = (frame: number): Sprite => once(`steam${frame % 4}`, 9, 12, on => {
  for (let k = 0; k < 3; k++) { const t = ((frame % 4) / 4 + k / 3) % 1; rect(on, Math.round(4 + Math.sin(t * 6 + k) * 2), Math.round(10 - t * 10), 2, 2, t < 0.5 ? 0xf2f4fb : 0xaab0c8) }
}, null)
/** Little stars round a head that hit the floor. */
export const dizzy = (frame: number): Sprite => once(`dizzy${frame % 6}`, 30, 12, on => {
  for (let k = 0; k < 4; k++) { const a = ((frame % 6) / 6 + k / 4) * Math.PI * 2, x = Math.round(14 + Math.cos(a) * 12), y = Math.round(5 + Math.sin(a) * 4); rect(on, x - 1, y, 3, 1, GOLD); rect(on, x, y - 1, 1, 3, GOLD) }
}, null)
export const confetti = (frame: number): Sprite => once(`confetti${frame % 12}`, 52, 40, on => {
  const inks = [GOLD, 0xff6f91, 0x8fd8f5, 0x8fd694, 0xcbb8ff]
  for (let k = 0; k < 22; k++) { const x = (k * 23 + 5) % 50, y = ((((frame % 12) / 12) + k * 0.29) % 1) * 38; rect(on, Math.round(x + Math.sin((frame / 12) * 6.28 + k)), Math.round(y), k % 2 === 0 ? 2 : 1, k % 3 === 0 ? 2 : 1, inks[k % 5] as number) }
}, null)

const SIGNS: Record<string, readonly string[]> = {
  '?': ['.kkkk.', 'kk..kk', '....kk', '...kk.', '..kk..', '......', '..kk..'],
  '!': ['..kk..', '..kk..', '..kk..', '..kk..', '..kk..', '......', '..kk..'],
  v: ['......', '.....k', '....kk', 'k..kk.', 'kkkk..', '.kk...', '......'],
  x: ['k....k', 'kk..kk', '.kkkk.', '..kk..', '.kkkk.', 'kk..kk', 'k....k'],
  z: ['kkkkkk', '...kk.', '..kk..', '.kk...', 'kkkkkk'],
  heart: ['.kk.kk.', 'kkkkkkk', 'kkkkkkk', '.kkkkk.', '..kkk..', '...k...'],
}
/** Words without words, over a head. */
export const bubble = (sign: '?' | '!' | 'v' | 'x' | 'heart' | '1' | '2' | '3', isUp = false): Sprite => once(`bubble${sign}${isUp}`, 17, 17, on => {
  const y = isUp ? 0 : 1, back = sign === '?' || sign === '!' ? 0xffd166 : sign === 'v' ? 0xc9f2c4 : sign === 'x' ? 0xffc9c9 : 0xffffff, ink = sign === 'heart' ? 0xe8384f : sign === 'v' ? 0x2f7a3f : sign === 'x' ? 0xb02a37 : 0x2a1f2e
  rect(on, 1, y, 13, 12, back); rect(on, 0, y + 1, 15, 10, back); rect(on, 6, y + 12, 3, 1, back); rect(on, 7, y + 13, 2, 1, back)
  const art = SIGNS[sign]
  if (art) letters(on, art, sign === 'heart' ? 4 : 5, y + 3, { k: ink })
  else for (let i = 0; i < Number(sign); i++) rect(on, 3 + i * 4, y + 5, 2, 2, ink)
})
export const snore = (frame: number): Sprite => once(`snore${frame % 3}`, 20, 18, on => {
  const f = frame % 3, art = SIGNS.z as string[]
  letters(on, art.map(r => r.slice(0, 4)).slice(1), 1, 13 - f, { k: 0xb9c6e6 }); if (f > 0) letters(on, art, 8, 6 - f, { k: 0xffffff })
}, 0x2a3358)

/** The fire in the hearth, and the kettle over it. */
export const fire = (frame: number): Sprite => once(`fire${frame % 4}`, 20, 18, on => {
  const f = frame % 4
  for (let k = 0; k < 5; k++) { const high = [7, 11, 13, 10, 6][(k + (f % 2)) % 5] as number, x = 2 + k * 3; rect(on, x, 16 - high, 3, high, 0xd8432c); rect(on, x, 17 - Math.round(high * 0.7), 3, Math.round(high * 0.7), 0xff8c42); if (k > 0 && k < 4) rect(on, x, 17 - Math.round(high * 0.4), 3, Math.round(high * 0.4), 0xffd166) }
  dot(on, 4 + f * 3, 1 + f, 0xffb35c)
}, null)

/** A low table with its pot, and a stool with a cushion on either side. */
export const table = (): Sprite => once('table', 44, 20, on => {
  for (const x of [1, 35]) { rect(on, x, 13, 8, 2, RED); rect(on, x, 15, 8, 2, WOOD.base); rect(on, x + 1, 17, 1, 3, WOOD.dark); rect(on, x + 6, 17, 1, 3, WOOD.dark) }
  rect(on, 11, 9, 22, 3, WOOD.lit); rect(on, 11, 9, 22, 1, WOOD.glow); rect(on, 11, 12, 22, 1, WOOD.deep); rect(on, 13, 13, 2, 7, WOOD.dark); rect(on, 29, 13, 2, 7, WOOD.dark)
  oval(on, 21, 5, 4, 3, 0x2f5d8c); rect(on, 19, 1, 5, 2, 0x5b80a8); rect(on, 25, 4, 3, 1, 0x2f5d8c); rect(on, 28, 6, 3, 3, PAPER); rect(on, 13, 6, 3, 3, PAPER)
})
/** A post bound in straw, to strike; `hit` pushes it. */
export const post = (hit = 0): Sprite => once(`post${hit}`, 18, 36, on => {
  rect(on, 2, 31, 14, 4, WOOD.dark); rect(on, 2, 31, 14, 1, WOOD.lit)
  const x = 6 + hit
  rect(on, x, 3, 6, 29, WOOD.base); rect(on, x, 3, 1, 29, WOOD.glow); rect(on, x + 5, 3, 1, 29, WOOD.dark)
  rect(on, x - 1, 6, 8, 13, 0xd9b36a); for (let y = 8; y < 18; y += 3) rect(on, x - 1, y, 8, 1, 0x9c7a3e); rect(on, x - 1, 6, 1, 13, 0xf0d79a); rect(on, x, 21, 6, 2, RED)
})
/** A wooden signpost that words are written on. */
export const sign = (wide: number, high: number): Sprite => once(`sign${wide}x${high}`, wide, high + 4, on => {
  rect(on, 3, high - 1, 2, 5, WOOD.dark); rect(on, wide - 5, high - 1, 2, 5, WOOD.dark)
  rect(on, 0, 0, wide, high, WOOD.dark); rect(on, 1, 1, wide - 2, high - 2, 0x3a2118); rect(on, 0, 0, wide, 1, WOOD.glow); dot(on, 1, 1, GOLD); dot(on, wide - 2, 1, GOLD)
})
/** A light round the door somebody can be put out of: it blinks while they are carried, and is red over it. */
export const glow = (wide: number, high: number, isOver: boolean, beat: number): Sprite => once(`glow${wide}x${high}/${isOver}/${beat}`, wide, high, on => {
  const color = isOver ? RED : beat === 0 ? GOLD : PAPER
  for (let i = 0; i < (isOver ? 4 : 2); i++) {
    rect(on, i, i, wide - 2 * i, 1, color); rect(on, i, high - 1 - i, wide - 2 * i, 1, color)
    rect(on, i, i, 1, high - 2 * i, color); rect(on, wide - 1 - i, i, 1, high - 2 * i, color)
  }
}, null)
/** A petal, a leaf, a flake or a firefly near the ground. */
export const mote = (color: number, turn: 0 | 1): Sprite => once(`mote${color}/${turn}`, 3, 3, on => {
  if (turn === 0) rect(on, 0, 1, 3, 1, color); else { rect(on, 1, 0, 1, 3, color); dot(on, 0, 1, color) }
}, null)
