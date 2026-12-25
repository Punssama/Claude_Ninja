// Letters drawn into the picture of the hall. A character of the terminal would bring its cell's own color
// with it and put a box over the picture, so the names at the ninjas' feet are written in pixels, with a
// thin dark edge. Vietnamese is put together from the letter and its marks.
import { edged, NONE, picture } from './brush'
import type { Picture } from './brush'

// Nine rows from the top of a tall letter: seven stand on the line, two hang below. Empty ones at the end
// are left out, and a letter is as wide as its widest row.
const GLYPHS: Readonly<Record<string, string>> = {
  A: '.##. #..# #..# #### #..# #..# #..#', B: '###. #..# #..# ###. #..# #..# ###.', C: '.##. #..# #... #... #... #..# .##.', D: '###. #..# #..# #..# #..# #..# ###.',
  E: '#### #... #... ###. #... #... ####', F: '#### #... #... ###. #... #... #...', G: '.##. #..# #... #.## #..# #..# .###', H: '#..# #..# #..# #### #..# #..# #..#',
  I: '### .#. .#. .#. .#. .#. ###', J: '..## ...# ...# ...# ...# #..# .##.', K: '#..# #..# #.#. ##.. #.#. #..# #..#', L: '#... #... #... #... #... #... ####',
  M: '#...# ##.## #.#.# #.#.# #...# #...# #...#', N: '#..# ##.# ##.# #.## #.## #..# #..#', O: '.##. #..# #..# #..# #..# #..# .##.', P: '###. #..# #..# ###. #... #... #...',
  Q: '.##. #..# #..# #..# #..# #.#. .#.#', R: '###. #..# #..# ###. #.#. #..# #..#', S: '.### #... #... .##. ...# ...# ###.', T: '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
  U: '#..# #..# #..# #..# #..# #..# .##.', V: '#...# #...# #...# #...# .#.#. .#.#. ..#..', W: '#...# #...# #...# #.#.# #.#.# #.#.# .#.#.', X: '#...# #...# .#.#. ..#.. .#.#. #...# #...#',
  Y: '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..', Z: '#### ...# ...# ..#. .#.. #... ####',
  a: '.... .... .##. ...# .### #..# .###', b: '#... #... ###. #..# #..# #..# ###.', c: '.... .... .### #... #... #... .###', d: '...# ...# .### #..# #..# #..# .###',
  e: '.... .... .##. #..# #### #... .###', f: '.## #.. ### #.. #.. #.. #..', g: '.... .... .### #..# #..# #..# .### ...# .##.', h: '#... #... ###. #..# #..# #..# #..#',
  i: '# . # # # # #', j: '.# .. .# .# .# .# .# .# #.', k: '#... #... #..# #.#. ##.. #.#. #..#', l: '#. #. #. #. #. #. .#',
  m: '..... ..... ##.#. #.#.# #.#.# #.#.# #.#.#', n: '.... .... ###. #..# #..# #..# #..#', o: '.... .... .##. #..# #..# #..# .##.', p: '.... .... ###. #..# #..# #..# ###. #... #...',
  q: '.... .... .### #..# #..# #..# .### ...# ...#', r: '... ... #.# ##. #.. #.. #..', s: '.... .... .### #... .##. ...# ###.', t: '.#. .#. ### .#. .#. .#. ..#',
  u: '.... .... #..# #..# #..# #..# .###', v: '..... ..... #...# #...# .#.#. .#.#. ..#..', w: '..... ..... #...# #...# #.#.# #.#.# .#.#.', x: '.... .... #..# #..# .##. #..# #..#',
  y: '.... .... #..# #..# #..# #..# .### ...# .##.', z: '.... .... #### ...# .##. #... ####',
  0: '.##. #..# #.## ##.# #..# #..# .##.', 1: '.#. ##. .#. .#. .#. .#. ###', 2: '.##. #..# ...# ..#. .#.. #... ####', 3: '###. ...# ...# .##. ...# ...# ###.',
  4: '...# ..## .#.# #..# #### ...# ...#', 5: '#### #... ###. ...# ...# #..# .##.', 6: '.##. #... #... ###. #..# #..# .##.', 7: '#### ...# ..#. ..#. .#.. .#.. .#..',
  8: '.##. #..# #..# .##. #..# #..# .##.', 9: '.##. #..# #..# .### ...# ...# .##.',
  ' ': '..', '!': '# # # # # . #', '"': '#.# #.#', '#': '.#.#. .#.#. ##### .#.#. ##### .#.#. .#.#.', $: '..#.. .#### #.#.. .###. ..#.# ####. ..#..',
  '%': '##..# ##.#. ...#. ..#.. .#... .#.## #..##', '&': '.#... #.#.. #.#.. .#... #.#.# #..#. .##.#', "'": '# #', '(': '.# #. #. #. #. #. .#', ')': '#. .# .# .# .# .# #.',
  '*': '... #.# .#. #.#', '+': '... ... .#. ### .#.', ',': '.. .. .. .. .. .# .# #.', '-': '... ... ... ###', '.': '. . . . . . #', '/': '...# ...# ..#. ..#. .#.. #... #...',
  ':': '. . # . . #', ';': '.. .. .# .. .. .# .# #.', '<': '... ..# .#. #.. .#. ..#', '=': '... ... ### ... ###', '>': '... #.. .#. ..# .#. #..', '?': '.##. #..# ...# ..#. .#.. .... .#..',
  '@': '.###. #...# #.### #.#.# #.### #.... .####', '[': '## #. #. #. #. #. ##', '\\': '#... #... .#.. .#.. ..#. ...# ...#', ']': '## .# .# .# .# .# ##', '^': '.#. #.#',
  _: '.... .... .... .... .... .... ####', '`': '#. .#', '{': '..# .#. .#. #.. .#. .#. ..#', '|': '# # # # # # # # #', '}': '#.. .#. .#. ..# .#. .#. #..', '~': '.... .... .... .#.# #.#.',
  '·': '. . . . #', '…': '..... ..... ..... ..... ..... ..... #.#.#', '↳': '... ... #.. .#. ..# .#. #..', // drawn as ›: in so few pixels the bent arrow reads as a 4
  '▸': '... ... #.. ##. ### ##. #..', '▶': '... ... #.. ##. ### ##. #..',
  '›': '... ... #.. .#. ..# .#. #..', '‹': '... ... ..# .#. #.. .#. ..#',
  'Đ': '.###. .#..# .#..# ###.# .#..# .#..# .###.', 'đ': '...#. ..### .###. #..#. #..#. #..#. .###.',
  '✓': '..... ..... ....# ...#. #.#.. .#...', '✗': '..... ..... #...# .#.#. ..#.. .#.#. #...#', '✕': '..... ..... #...# .#.#. ..#.. .#.#. #...#',
  '–': '.... .... .... ####', '—': '..... ..... ..... #####', '‘': '.# #.', '’': '.# #.', '“': '.#.# #.#.', '”': '.#.# #.#.',
}
/** Marks over a letter, two rows each. */
const OVER: Readonly<Record<string, readonly string[]>> = {
  '\u0300': ['#.', '.#'], '\u0301': ['.#', '#.'], '\u0302': ['.#.', '#.#'], '\u0303': ['.#.#', '#.#.'], '\u0306': ['#.#', '.#.'], '\u0308': ['#.#', '...'], '\u0309': ['##', '.#'],
}
const HORN = '\u031b', BELOW = '\u0323'
const ABOVE = 5 // rows kept free over a tall letter for two marks, one on the other
const ROWS = ABOVE + 9
const EDGE = 0x140d10

type Letter = { base: string; marks: string[] }
/** The text as letters with their marks; a run of what cannot be drawn is one `…`. */
function lettered(text: string): Letter[] {
  const out: Letter[] = []
  let isLost = false
  for (const ch of text.normalize('NFD')) {
    if (ch === HORN || ch === BELOW || OVER[ch] !== undefined) { if (!isLost) out.at(-1)?.marks.push(ch) }
    else if (GLYPHS[ch] !== undefined) { out.push({ base: ch, marks: [] }); isLost = false }
    else if (!isLost) { out.push({ base: '…', marks: [] }); isLost = true }
  }
  return out
}

const rowsOf = (base: string): string[] => (GLYPHS[base] as string).split(' ')
const wideOf = ({ base, marks }: Letter): number => Math.max(...rowsOf(base).map(row => row.length)) + (marks.includes(HORN) ? 1 : 0)

/** How many of its own pixels a text takes across, its edge included. */
export function measure(text: string): number {
  const letters = lettered(text)
  return letters.reduce((n, letter) => n + wideOf(letter) + 1, letters.length === 0 ? 2 : 1)
}
/** The text, cut short where it takes more than `most` of its own pixels across. */
export function fitted(text: string, most: number): string {
  if (measure(text) <= most) return text
  const kept = [...text]
  while (kept.length > 0 && measure(`${kept.join('').trimEnd()}…`) > most) kept.pop()
  return `${kept.join('').trimEnd()}…`
}
/** The terminal's pixels in one of a letter's, for cells this high. */
export const sizeFor = (cellHeight: number): number => Math.max(1, Math.round(cellHeight / 10.5))
/** Where the middle of a tall letter is, from the top of a written picture. */
export const MIDDLE = 1 + ABOVE + 3.5

const kept = new Map<string, Picture>()
const MOST_KEPT = 400
/** A text as a picture, one pixel to a pixel, with its edge around it. */
export function written(text: string, color: number): Picture {
  const name = `${color} ${text}`
  const known = kept.get(name)
  if (known) return known
  const letters = lettered(text)
  const on = picture(Math.max(1, measure(text) - 2), ROWS, NONE)
  const set = (x: number, y: number) => { if (x >= 0 && x < on.width && y >= -ABOVE && y < 9) on.pixels[(y + ABOVE) * on.width + x] = color }
  const put = (art: readonly string[], x: number, y: number) => art.forEach((row, r) => { for (let c = 0; c < row.length; c++) if (row[c] === '#') set(x + c, y + r) })
  let x = 0
  for (const letter of letters) {
    const { base, marks } = letter
    const rows = rowsOf(base), wide = wideOf(letter), own = wide - (marks.includes(HORN) ? 1 : 0)
    put(rows, x, 0)
    let top = rows.findIndex(row => row.includes('#'))
    if (top < 0) top = 0
    // the dot of an i makes way for what is put on it
    if (base === 'i' && marks.some(m => OVER[m] !== undefined)) { set(x, 0); on.pixels[ABOVE * on.width + x] = NONE; top = 2 }
    let over = top - 3
    for (const mark of marks) {
      if (mark === HORN) put(['#', '#'], x + own, top - 1)
      else if (mark === BELOW) set(x + Math.floor((own - 1) / 2), 8)
      else {
        const art = OVER[mark] as readonly string[]
        put(art, x + Math.floor((own - (art[0] as string).length) / 2), over)
        over -= 2
      }
    }
    x += wide + 1
  }
  const made = edged(on, EDGE)
  if (kept.size >= MOST_KEPT) kept.clear()
  kept.set(name, made)
  return made
}
