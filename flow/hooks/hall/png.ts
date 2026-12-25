// Pictures for the terminal: a piece of the hall as a small PNG file. The hall is drawn in large square
// pixels, and a piece has the size of its cells in the terminal's own pixels, for kitty would blur what it
// has to scale. That repeats every pixel and every row, which is what the packing below looks for: a run
// of one color, and what already stood in the row above. So a piece takes some hundred bytes.

const TABLE = Int32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; return c })
function crc(bytes: Uint8Array, from: number, to: number): number {
  let c = -1
  for (let i = from; i < to; i++) c = (TABLE[(c ^ (bytes[i] as number)) & 255] as number) ^ (c >>> 8)
  return ~c
}

// deflate's fixed codes, turned round once: its codes are written from their high end, all else from the low
const turned = (code: number, bits: number) => { let out = 0; for (let i = 0; i < bits; i++) out |= ((code >> i) & 1) << (bits - 1 - i); return out }
const LITERAL = Uint16Array.from({ length: 256 }, (_, v) => (v < 144 ? turned(0x30 + v, 8) : turned(0x190 + v - 144, 9)))
const literalBits = (v: number) => (v < 144 ? 8 : 9)
const MOST = 258
const LENGTH = new Uint32Array(MOST + 1), LENGTH_BITS = new Uint8Array(MOST + 1)
for (let code = 257, base = 3; code < 285; code++) {
  const extra = code < 265 ? 0 : (code - 261) >> 2, bits = code < 280 ? 7 : 8
  const word = code < 280 ? turned(code - 256, 7) : turned(0xc0 + code - 280, 8)
  for (let i = 0; i < 1 << extra && base + i < MOST; i++) { LENGTH[base + i] = word | (i << bits); LENGTH_BITS[base + i] = bits + extra }
  base += 1 << extra
}
LENGTH[MOST] = turned(0xc5, 8); LENGTH_BITS[MOST] = 8
/** How far back a match starts, as the bits that say so. */
function distance(back: number): { word: number; bits: number } {
  if (back <= 4) return { word: turned(back - 1, 5), bits: 5 }
  const top = 31 - Math.clz32(back - 1), extra = top - 1, half = ((back - 1) >> extra) & 1
  return { word: turned(top * 2 + half, 5) | (((back - 1) & ((1 << extra) - 1)) << 5), bits: 5 + extra }
}
const NEXT = distance(1)

const HEAD = [137, 80, 78, 71, 13, 10, 26, 10]
const END = [0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130]
let out = new Uint8Array(65536)
let row = new Uint8Array(1024), above = new Uint8Array(1024)
// colors of a piece: a small table that is emptied by counting on
const SLOTS = 2048
const slotColor = new Uint32Array(SLOTS), slotIndex = new Uint8Array(SLOTS), slotAge = new Uint32Array(SLOTS)
let age = 0

/** A picture in square pixels, `0xRRGGBB` each. */
export type Picture = { width: number; height: number; pixels: Uint32Array }

/**
 * The piece of `picture` from (`x`, `y`), `width` by `height` of the terminal's pixels, as a PNG file.
 * Every pixel of the picture is `scale` of the terminal's across and down; `x` and `y` count the terminal's.
 */
export function png(picture: Picture, x: number, y: number, width: number, height: number, scale: number): Uint8Array {
  const wide = width + 1, { pixels } = picture
  const room = 1100 + ((wide * height * 9) >> 3)
  if (out.length < room) out = new Uint8Array(room * 2)
  if (row.length < wide) { row = new Uint8Array(wide * 2); above = new Uint8Array(wide * 2) }
  age += 1
  let colors = 0
  let at = HEAD.length
  out.set(HEAD)
  const word = (v: number) => { out[at] = v >>> 24; out[at + 1] = v >>> 16; out[at + 2] = v >>> 8; out[at + 3] = v; at += 4 }
  const name = (a: number, b: number, c: number, d: number) => { out[at] = a; out[at + 1] = b; out[at + 2] = c; out[at + 3] = d; at += 4 }
  word(13); name(73, 72, 68, 82); word(width); word(height)
  out[at] = 8; out[at + 1] = 3; out[at + 2] = 0; out[at + 3] = 0; out[at + 4] = 0; at += 5
  word(crc(out, 12, at))
  // the colors come first in the file but are known last: their place is kept free, and what is not used is closed up
  const paletteAt = at, dataAt = at + 12 + 768
  at = dataAt + 8

  let hold = 0, held = 0
  const put = (value: number, bits: number) => {
    hold |= value << held
    held += bits
    while (held >= 8) { out[at++] = hold; hold >>>= 8; held -= 8 }
  }
  out[at++] = 0x78; out[at++] = 0x01
  put(3, 3) // one block, the last, in fixed codes

  const up = distance(wide)
  const match = (length: number, far: { word: number; bits: number }) => {
    while (length > 0) {
      // never leave a rest shorter than a match may be
      const part = length <= MOST ? length : length - MOST < 3 ? MOST - 3 : MOST
      put(LENGTH[part] as number, LENGTH_BITS[part] as number)
      put(far.word, far.bits)
      length -= part
    }
  }
  let a = 1, b = 0 // the sum at the end of the data
  const add = (bytes: Uint8Array) => {
    for (let i = 0; i < wide;) {
      const end = Math.min(wide, i + 3800)
      for (; i < end; i++) { a += bytes[i] as number; b += a }
      a %= 65521; b %= 65521
    }
  }

  let from = 0
  while (from < height) {
    const py = Math.floor((y + from) / scale)
    const until = Math.min(height, (py + 1) * scale - y)
    const line = py * picture.width
    row[0] = 0
    let px = Math.floor(x / scale), left = (px + 1) * scale - x
    for (let i = 1; i < wide;) {
      const color = (py < picture.height && px < picture.width ? pixels[line + px] : 0) as number
      let slot = (Math.imul(color, 0x9e3779b1) >>> 21) & (SLOTS - 1)
      while (slotAge[slot] === age && slotColor[slot] !== color) slot = (slot + 1) & (SLOTS - 1)
      if (slotAge[slot] !== age) {
        // more colors than a picture may have are drawn in the last one; nothing here comes near that
        slotAge[slot] = age; slotColor[slot] = color; slotIndex[slot] = Math.min(255, colors)
        if (colors < 256) { const p = paletteAt + 8 + colors * 3; out[p] = color >>> 16; out[p + 1] = color >>> 8; out[p + 2] = color; colors += 1 }
      }
      const value = slotIndex[slot] as number
      const end = Math.min(wide, i + left)
      while (i < end) row[i++] = value
      px += 1; left = scale
    }
    for (let i = 0; i < wide;) {
      let same = 0
      if (from > 0) while (i + same < wide && row[i + same] === above[i + same]) same++
      let run = 0
      if (i > 0) { const last = row[i - 1]; while (i + run < wide && row[i + run] === last) run++ }
      if (run >= 3 && run >= same - 2) { match(run, NEXT); i += run }
      else if (same >= 3) { match(same, up); i += same }
      else { const v = row[i] as number; put(LITERAL[v] as number, literalBits(v)); i += 1 }
    }
    add(row)
    const again = until - from - 1
    if (again > 0) {
      match(again * wide, up)
      for (let i = 0; i < again; i++) add(row)
    }
    const swap = above; above = row; row = swap
    from = until
  }
  put(0, 7) // the end of the block
  if (held > 0) out[at++] = hold
  out[at++] = b >>> 8; out[at++] = b; out[at++] = a >>> 8; out[at++] = a
  const size = at - dataAt - 8
  const end = at
  at = dataAt; word(size); name(73, 68, 65, 84)
  at = end; word(crc(out, dataAt + 4, end))
  const dataEnd = at
  at = paletteAt; word(colors * 3); name(80, 76, 84, 69)
  at += colors * 3; word(crc(out, paletteAt + 4, at))
  out.copyWithin(at, dataAt, dataEnd)
  at += dataEnd - dataAt
  out.set(END, at)
  return out.subarray(0, at + END.length)
}

/** As the interface takes it. */
export const text64 = (bytes: Uint8Array): string => (bytes as Uint8Array & { toBase64: () => string }).toBase64()
