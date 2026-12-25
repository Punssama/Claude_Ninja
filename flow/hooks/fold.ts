// Breaks a line of text early, so it ends before the small ninja instead of running under it.
import { cells } from './dashboard'

/** `text` with some of its spaces turned into line breaks: `first` columns for its first line, `rest` for the others. */
export function fold(text: string, first: number, rest: number): string {
  return text.split('\n').map((line, i) => {
    let out = ''
    let left = i === 0 ? first : rest
    for (const word of line.split(' ')) {
      const size = cells(word).length
      if (out !== '' && size + 1 > left) { out += '\n' + word; left = rest - size } else { out += (out === '' ? '' : ' ') + word; left -= size + (out === word ? 0 : 1) }
    }
    return out
  }).join('\n')
}
