// Another Claude process that the general calls for a piece too large for a soldier.
import type { Force } from './plan'

const CALL = [
  'cd "$1" || exit 1',
  'unset CLAUDECODE CLAUDE_CODE_SESSION_ID CLAUDE_CODE_CHILD_SESSION CLAUDE_CODE_ENTRYPOINT '
    + 'CLAUDE_PID',
  'unset CLAUDE_CODE_MESSAGING_SOCKET CLAUDE_CODE_MESSAGING_TOKEN',
  'exec claude --bg --name "$2" ${3:+--model "$3"} ${4:+--effort "$4"} "$5"',
].join('\n')

/** The command that starts it in the background. */
export const summoning = (cwd: string, name: string, by: Force, task: string): string[] => [
  'sh',
  '-c',
  CALL,
  'sh',
  cwd,
  name,
  by.model,
  by.effort,
  [
    'Another Claude, which leads a larger task, called you for one piece of it. Do it whole '
      + 'and nothing beside it.',
    'Others may work in the same folder: leave changes that are not yours alone. Do not commit '
      + 'or push unless the order says so.',
    'End with a report: what you changed and where (name the folder or branch if it is not the '
      + 'one you began in), what you checked, and what is unfinished. Your last message is what is '
      + 'carried back.',
    '',
    task,
  ].join('\n'),
]

// What is not read as commands, whichever comes first: an escaped character, a remark, a heredoc up
// to its end, words in quotes. One pattern goes over the line once, or a quote inside a remark would
// be taken for the beginning of a word.
const ASIDE = new RegExp(
  [
    String.raw`\\[^]`,
    String.raw`(?<=^|\s)#[^\n]*`,
    String.raw`<<-?\s*(?<q>['"]?)(?<end>\w+)\k<q>(?<rest>[^\n]*)\n(?:[^]*?\n)??\s*\k<end>(?=\s|$)`,
    String.raw`'(?<plain>[^']*)'`,
    String.raw`"(?<open>(?:\\[^]|[^"\\])*)"`,
  ].join('|'),
  'g',
)
const SHELL = /\b(?:ba|z|da)?sh(?:\s+-\w+)*\s+-\w*c\s+$/

/** The commands of a line. What `sh -c` is given, and "$(…)", are commands all the same. */
function bare(line: string): string {
  return line.replace(ASIDE, (all: string, ...more: unknown[]) => {
    const { rest, plain, open } = more.at(-1) as Record<string, string | undefined>
    const at = more.at(-3) as number
    if (rest !== undefined) return bare(rest)
    const said = plain ?? open
    if (said === undefined) return all === '\\\n' ? ' ' : all.startsWith('#') ? '' : 'q'
    if (SHELL.test(line.slice(Math.max(0, at - 60), at))) return `;${bare(said)};`
    if (/^[\w$./~{}-]+$/.test(said)) return said // one word is the same without its quotes
    const inside = open === undefined ? '' : bare(open)
    return /\$\(|`/.test(inside) ? `q${inside}` : 'q'
  })
}

// Words that run another command, which may have flags, times and variables of their own before it.
const RUNS = String.raw`(?:exec|nohup|setsid|time|env|xargs|timeout)`
  + String.raw`(?:\s+(?:-\S+|\d[^\s=]*|\w+=\S*|[A-Z_]+|\{\}))*`
// Where a command begins: at the start, after what joins two, or after such a word.
const AT = String.raw`(?:^|[;&|(\n\x60!]|\{\s|`
  + String.raw`\b(?:do|then|else|if|while|until|command|${RUNS})\s)`
// What can be asked of claude that sets no Claude to work. `plugin eval` does set some.
const IDLE = String.raw`(?:--help|--version|-h|-v|plugins?(?!\s+eval\b)|mcp|agents|stop|rm|logs|`
  + String.raw`doctor|config|update|install|auth)(?![\w-])`
// It may be called by its path, and with nothing after it when it is fed by another command.
const NAME = String.raw`(?:\w+=\S*\s+)*(?:[^\s;&|()"'=]*/)?claude`
const WORK = new RegExp(
  String.raw`${AT}\s*${NAME}(?:\s+(?!${IDLE})["'\w$-]|\s*(?:$|[<>|;&)\n\x60]))`,
)

/**
 * Whether a line for the shell would set another Claude to work, anywhere in it. This keeps the
 * general from doing it without a thought; it is no wall against one who means to.
 */
export const startsClaude = (line: string): boolean => WORK.test(bare(line))

/** The job that `claude --bg` says it began. */
export const jobIn = (out: string): string | null =>
  /claude attach ([A-Za-z0-9][\w-]*)/.exec(out.replace(/\u001b\[[0-9;]*m/g, ''))?.[1] ?? null

/** Its report: the words of its last answer, once that answer is the end of a turn. */
export function reportIn(lines: readonly string[]): string {
  for (const line of lines.toReversed()) {
    try {
      const { type, isSidechain, message } = JSON.parse(line) as {
        type?: string
        isSidechain?: boolean
        message?: {
          stop_reason?: string | null
          content?: { type: string; text?: string }[] | string
        }
      }
      if (isSidechain === true) continue
      if (type === 'user') return '' // it was asked something after its last answer
      if (type !== 'assistant' || !Array.isArray(message?.content)) continue
      if (message.stop_reason !== 'end_turn') return ''
      const text = message.content
        .filter(b => b.type === 'text')
        .map(b => b.text ?? '')
        .join('\n')
        .trim()
      if (text !== '') return text
    } catch {
      /* cut, or not a row of the talk */
    }
  }
  return ''
}
