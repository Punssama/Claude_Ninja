// A line with its colors, read column by column. It has no drawing of its own, so the viewer outside
// Claude Code measures text with it too.
/** One column of a line; `ch` is empty in the second column of a wide character. */
export type Cell = { ch: string; color?: string; bold?: true }

const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]|\p{Emoji_Presentation}/u

export function cells(line: string): Cell[] {
  const out: Cell[] = []
  let color: string | undefined
  let bold = false
  for (const [ch, codes] of line.matchAll(/\x1b\[([0-9;]*)m|[^\x1b]/gu)) {
    if (codes !== undefined) {
      const n = codes.split(';').map(Number)
      for (let i = 0; i < n.length; i++) {
        if (n[i] === 0) { color = undefined; bold = false } else if (n[i] === 1) bold = true
        else if (n[i] === 38 && n[i + 1] === 2) { color = '#' + n.slice(i + 2, i + 5).map(v => v.toString(16).padStart(2, '0')).join(''); i += 4 }
      }
      continue
    }
    const last = out.at(-1)
    if (/\p{M}/u.test(ch) && last) { last.ch += ch; continue }
    const cell: Cell = { ch, ...(color === undefined ? {} : { color }), ...(bold ? { bold: true as const } : {}) }
    out.push(cell)
    if (WIDE.test(ch)) out.push({ ...cell, ch: '' })
  }
  return out
}

