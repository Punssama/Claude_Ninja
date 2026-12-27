// The hall's pieces for terminals without the kitty protocol: as sixels, and as characters.
import { expect, test } from 'claude-code/testing'

import { helper, sceneLines, SIXEL_CELL, wordLine } from '../hooks/easel'
import { mosaic, read, sheetOf } from '../hooks/hall/mosaic'
import { build } from '../hooks/hall/show'
import { sixel } from '../hooks/hall/sixel'

/** The pixels a terminal would show of a sixel, null where it was left as it was. */
function decoded(text: string): { width: number; height: number; pixels: (string | null)[] } {
  const [, wide, high, body] = /^\x1bP0;1;0q"1;1;(\d+);(\d+)([^\x1b]*)\x1b\\$/.exec(text) ?? []
  const width = Number(wide), height = Number(high)
  const pixels = new Array<string | null>(width * height).fill(null), palette = new Map<number, string>()
  let x = 0, y = 0, color = 0
  for (const [all, share, n, times, sign] of (body ?? '').matchAll(/#(\d+;2;\d+;\d+;\d+)|#(\d+)|(?:!(\d+))?([?-~])|[$-]/g)) {
    if (share !== undefined) { const [id, , ...rgb] = share.split(';'); palette.set(Number(id), rgb.join()) }
    else if (n !== undefined) color = Number(n)
    else if (all === '$') x = 0
    else if (all === '-') { x = 0; y += 6 }
    else for (let i = 0; i < Number(times ?? 1); i++, x++) for (let b = 0; b < 6; b++) {
      if (((sign ?? '?').charCodeAt(0) - 63) & (1 << b)) pixels[(y + b) * width + x] = palette.get(color) ?? 'unknown'
    }
  }
  return { width, height, pixels }
}
const RED = 0xff0000, BLUE = 0x0000ff, HERE = { x: 0, y: 0 }

test('a sixel shows every pixel in its own color, in the size that was asked for', () => {
  const art = { width: 2, height: 2, pixels: Uint32Array.from([RED, BLUE, BLUE, RED]) }
  // 7 by 5 to a pixel: neither the bands nor the colors end where the picture's pixels do
  const { width, height, pixels } = decoded(sixel(art, 0, 0, 14, 10, { out: 7, art: 1 }, { out: 5, art: 1 }, HERE))
  expect([width, height]).toEqual([14, 10])
  const wrong = pixels.filter((p, i) => p !== ((i % 14 < 7) === (i < 70) ? '100,0,0' : '0,0,100'))
  expect(wrong).toEqual([])
})

test('letters lie over a sixel, and nothing is set beyond its edge', () => {
  const floor = { width: 4, height: 4, pixels: new Uint32Array(16).fill(BLUE) }, one = { out: 4, art: 1 }
  const dot = { width: 1, height: 1, pixels: Uint32Array.from([RED]), x: 14, y: 14, size: 4 }
  const { pixels } = decoded(sixel(floor, 0, 0, 16, 16, one, one, HERE, [dot]))
  expect(pixels.filter(p => p === '100,0,0').length).toBe(4)
  expect(pixels.includes(null)).toBe(false)
})

test('a piece in characters keeps an edge where it is, and a plain floor plain', () => {
  const cell = { width: 4, height: 6 }, one = { out: 1, art: 1 }
  const piece = (color: (x: number, y: number) => number) => {
    const pixels = Uint32Array.from({ length: 8 * 6 }, (_, i) => color(i % 8, Math.floor(i / 8)))
    const png = mosaic(cell, 3)({ width: 8, height: 6, pixels }, 0, 0, 8, 6, one, one, HERE)
    return sheetOf({ grid: [[{ png, rows: 1 }]] } as never).map(row => read(row, 3))
  }
  expect(piece(() => BLUE)).toEqual([[{ text: '  ', backgroundColor: '#0000ff' }]])
  // red on the left half of the second character
  expect(piece((x, _) => (x === 4 || x === 5 ? RED : BLUE))).toEqual([[
    { text: ' ', backgroundColor: '#0000ff' }, { text: '▐', color: '#0000ff', backgroundColor: '#ff0000' },
  ]])
})

test('a hall in characters is never more than the engine draws', () => {
  const cell = { width: 5, height: 10 }, columns = 175, rows = 80 // as many as there may be
  const show = build({ columns, rows, cell }, 'night', 'snow', 1, false, null, mosaic(cell, 3))
  const sheet = sheetOf(show)
  expect(sheet.length).toBe(show.size.rows)
  for (const row of sheet) {
    expect(read(row, 3).reduce((n, { text }) => n + [...text].length, 0)).toBe(show.size.columns)
  }
  expect(sheet.join('').length < 90_000).toBe(true)
})

test('the helper is told of a scene in lines, and words can hold no command for the terminal', () => {
  const cell = SIXEL_CELL, show = build({ columns: 62, rows: 21, cell }, 'night', 'snow', 0, false, null, sixel)
  const lines = sceneLines(7, show).trimEnd().split('\n')
  expect(lines[0]).toBe(`S 7 ${show.size.columns} ${show.size.rows}`)
  expect(lines.length).toBe(show.tiles.length + 1)
  expect(lines.slice(1).every(line => /^T t\d+-\d+ \d+ \d+ \d+ \d+ \x1bP0;1;0q[^\n]*\x1b\\$/.test(line))).toBe(true)
  // its tiles leave no cell of the hall out
  expect(show.tiles.reduce((n, { columns, rows }) => n + columns * rows, 0)).toBe(show.size.columns * show.size.rows)
  const plate = { x: 3, y: 1, columns: 4, text: 'a\x1b[2J\u001fb', color: '#ff0000', backgroundColor: '#000010', isBold: true }
  expect(wordLine([plate])).toBe('W\u001f3 1 7 1;38;2;255;0;0;48;2;0;0;16 a [2J b\n')
})

test('the helper is called for one process, and by nothing but numbers', () => {
  const argv = helper(4242, true)
  expect(argv[0]).toBe('pwsh')
  expect(argv.at(-1)).toContain('::Run($r, 4242, $true)')
  expect(argv.at(-1)).not.toContain('"')
})
