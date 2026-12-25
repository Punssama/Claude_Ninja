// The small ninja's own parts, for all its scenes. One unit here is one dot.
import type { Canvas } from './canvas'

export const HIGH = 12
export type Eyes = 'open' | 'closed' | 'happy' | 'wide' | 'left' | 'dizzy'

// A character is 2 dots by 3 and holds two colors, so everything here starts on an even column and
// keeps to its own row of characters: headband, eyes, and two for the body or what stands before it.
export const ROW = 3

/** The head, 14 dots wide from `x` and two characters tall. `wave` moves the ends of the headband. */
export function head(c: Canvas, x: number, eyes: Eyes, wave: number): void {
  for (let i = 0; i < 4; i++) {
    const up = Math.round(Math.sin(i * 1.2 - wave) * Math.min(1.2, i * 0.55))
    c.rect(x - 2 - i * 2, 1 + up, x - i * 2, 2 + up, 'red')
    if (i < 3) c.rect(x - 2 - i * 2, 3 - up, x - i * 2, 4 - up, 'red')
  }
  c.rect(x, 0, x + 14, 1, 'black')
  c.rect(x, 1, x + 14, ROW, 'red'); c.rect(x + 4, 1, x + 10, ROW, 'plate')
  c.rect(x, ROW, x + 14, 5, 'orange'); c.rect(x + 12, ROW, x + 14, 5, 'orangeDark')
  c.rect(x, 5, x + 14, 6, 'black') // the mask
  for (const [at, inner] of [[x + 2, x + 4], [x + 10, x + 9]] as const) {
    if (eyes === 'open') { c.rect(at, ROW, at + 2, 5, 'eye'); c.rect(at, 4, at + 1, 5, 'white'); c.rect(inner, ROW, inner + 1, 4, 'eye') }
    else if (eyes === 'closed') c.rect(at, 4, at + 2, 5, 'eye')
    else if (eyes === 'wide') { c.rect(at, ROW, at + 2, 5, 'white'); c.rect(at, ROW, at + 1, 4, 'eye') }
    else if (eyes === 'left') { c.rect(at, ROW, at + 2, 5, 'eye'); c.rect(at + 1, 4, at + 2, 5, 'white') }
    else if (eyes === 'dizzy') { c.rect(at, ROW, at + 1, 4, 'eye'); c.rect(at + 1, 4, at + 2, 5, 'eye') }
    else { c.rect(at, ROW, at + 2, 4, 'eye'); c.rect(at - 1, 4, at, 5, 'eye'); c.rect(at + 2, 4, at + 3, 5, 'eye') }
  }
}

/** All that shows of the head over a scroll held right before it, one character tall: headband and eyes. */
export function peek(c: Canvas, x: number, eyes: Eyes, wave: number): void {
  for (let i = 0; i < 4; i++) {
    const up = i > 1 && Math.sin(i * 1.2 - wave) > 0 ? 0 : 1
    c.rect(x - 2 - i * 2, up, x - i * 2, up + 1, 'red')
  }
  c.rect(x, 0, x + 14, 2, 'red'); c.rect(x + 4, 0, x + 10, 2, 'plate')
  c.rect(x, 2, x + 14, ROW, 'orange')
  for (const at of [x + 2, x + 10]) c.rect(at, 2, at + 2, ROW, eyes === 'open' ? 'eye' : 'orangeDark')
}

/** What shows of the body under the mask: a red sash on orange. */
export function body(c: Canvas, x: number): void {
  c.rect(x, 6, x + 14, HIGH, 'orange'); c.rect(x + 12, 6, x + 14, HIGH, 'orangeDark'); c.rect(x, 9, x + 14, 10, 'red')
}
