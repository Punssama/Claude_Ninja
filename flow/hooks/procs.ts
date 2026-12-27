// What `/plist` knows about each session on this machine, how it opens one, and how it lays them out.
// Nothing here touches the engine, so that all of it can be tried by itself.
import type { Proc } from '../types'
import { widthOf } from './dojo/page'
import { C } from './paint'

// Brings the window that a process runs in to the front: the one whose process is an ancestor of it.
// Hyprland only; says no where it cannot. Where the window beneath the pointer has the focus, the pointer
// goes along: Hyprland may leave it on a neighbor, which would take over as soon as the mouse is touched.
const RAISE = [
  'follow() {',
  '  case "$(hyprctl getoption input:follow_mouse)" in *"int: 0"*) return ;; esac',
  '  a=${windows%%"\\"pid\\":$p,"*}; a=${a##*"\\"at\\":["}; s=${a#*"\\"size\\":["}',
  '  x=${a%%,*} y=${a#*,} w=${s%%,*} h=${s#*,}; y=${y%%]*} h=${h%%]*}',
  '  x=$((x + w / 2)) y=$((y + h / 2))',
  '  [ "$(hyprctl dispatch "hl.dsp.cursor.move({ x = $x, y = $y })")" = ok ] \\',
  '    || hyprctl dispatch movecursor "$x $y"',
  '}',
  'raise() {',
  '  p=$1',
  '  command -v hyprctl >/dev/null && [ -n "$HYPRLAND_INSTANCE_SIGNATURE" ] || return 1',
  '  windows=$(hyprctl clients -j | tr -d " \\n")',
  '  while [ "${p:-0}" -gt 1 ]; do',
  '    case "$windows" in *"\\"pid\\":$p,"*)',
  '      [ "$(hyprctl dispatch "hl.dsp.focus({ window = \\"pid:$p\\" })")" = ok ] \\',
  '        || [ "$(hyprctl dispatch focuswindow "pid:$p")" = ok ] || return 1',
  '      follow >/dev/null 2>&1; return 0 ;;',
  '    esac',
  '    p=$(ps -o ppid= -p "$p" | tr -d " ")',
  '  done',
  '  return 1',
  '}',
].join('\n')

// Goes to a background session: the window it is already open in, else a new one. $1 its job, $2 its folder.
const ATTACH = [
  RAISE,
  'job=$1; cd "$2" 2>/dev/null',
  'for p in $(pgrep -f "claude attach $job\\$" 2>/dev/null); do raise "$p" && exit 0; done',
  'unset CLAUDECODE CLAUDE_CODE_SESSION_ID CLAUDE_CODE_CHILD_SESSION CLAUDE_CODE_ENTRYPOINT CLAUDE_PID',
  'unset CLAUDE_CODE_MESSAGING_SOCKET CLAUDE_CODE_MESSAGING_TOKEN',
  'if [ -n "$KITTY_WINDOW_ID" ] && command -v kitty >/dev/null; then',
  '  exec kitty --detach claude attach "$job"',
  'fi',
  'if [ "$(uname)" = Darwin ]; then',
  '  exec osascript -e "tell application \\"Terminal\\" to do script \\"claude attach $job\\""',
  'fi',
  'command -v setsid >/dev/null || exit 4', // without it nothing would open, and nobody would be told
  'for t in "$TERMINAL" x-terminal-emulator kitty foot alacritty; do',
  '  [ -n "$t" ] && command -v "$t" >/dev/null || continue',
  '  setsid "$t" -e claude attach "$job" >/dev/null 2>&1 & exit 0',
  'done',
  'exit 4',
].join('\n')

// $1 the session's process
const FOCUS = [RAISE, 'raise "$1" || exit 4'].join('\n')

// Notifications go over the bus by hand: notify-send 0.8.8 takes some servers for ones without actions.
const NOTIFIER = 'org.freedesktop.Notifications'
const PLACE = '/org/freedesktop/Notifications'
// Waits, detached, for a click on notification $1, upon which the rest of the arguments are run.
const WAIT = [
  'id=$1; shift; d=$(mktemp -d) && mkfifo "$d/f" || exit 1',
  `timeout 3600 gdbus monitor --session --dest ${NOTIFIER} --object-path ${PLACE} >"$d/f" & ear=$!`,
  'exec 3<"$d/f"; rm -r "$d"',
  'while read -r line <&3; do',
  '  case "$line" in',
  '    *"ActionInvoked (uint32 $id, "*) kill "$ear"; exec "$@" ;;',
  '    *"NotificationClosed (uint32 $id, "*) kill "$ear"; exit ;;',
  '  esac',
  'done',
].join('\n')
// Puts a notification up and says its number. $1 what waits, $2 its title, $3 its words, both quoted for the
// bus. 4 where there is nothing to raise it with.
const CALL = [
  'command -v gdbus >/dev/null && command -v setsid >/dev/null || exit 4',
  'wait=$1 title=$2 body=$3; shift 3',
  `out=$(gdbus call --session --dest ${NOTIFIER} --object-path ${PLACE} --method ${NOTIFIER}.Notify \\`,
  '  \'"Claude Code"\' 0 \'""\' "$title" "$body" "[\'default\', \'Open\', \'open\', \'Open\']" "{\'urgency\': <byte 1>}" "int32 -1") || exit 4',
  'id=${out#*uint32 }; id=${id%%,*}',
  'setsid sh -c "$wait" sh "$id" "$@" >/dev/null 2>&1 </dev/null &',
  'echo "$id"',
].join('\n')

/** The command that calls the person, and runs `then` if they answer by a click. It prints the call's number. */
export function calling(title: string, body: string, then: readonly string[]): string[] {
  // a notification server may read its words as markup
  const plain = body.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return ['sh', '-c', CALL, 'sh', WAIT, JSON.stringify(title), JSON.stringify(plain), ...then]
}

/** The command that takes a notification back; what waits for its click ends with it. */
export const closing = (id: number): string[] => [
  'gdbus', 'call', '--session', '--dest', NOTIFIER, '--object-path', PLACE, '--method', `${NOTIFIER}.CloseNotification`, String(id),
]

/** The command that takes the person to this session. */
export function opening({ pid, isBackground, job, cwd }: {
  pid: number; isBackground: boolean; job: string; cwd: string
}): string[] | null {
  if (isBackground && /^[A-Za-z0-9][\w-]*$/.test(job)) return ['sh', '-c', ATTACH, 'sh', job, cwd]
  return Number.isInteger(pid) && pid > 1 ? ['sh', '-c', FOCUS, 'sh', String(pid)] : null
}

/** The memory each process holds, in KB, out of `ps -o pid=,rss=`. */
export const memories = (out: string): Map<number, number> => new Map(
  out.split('\n').map(line => line.trim().split(/\s+/).map(Number))
    .filter(pair => pair.length === 2 && pair.every(Number.isFinite)) as [number, number][],
)

/** What a row of a transcript asked, if it is something the person said. */
export function askedIn(lines: readonly string[]): string {
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i] as string
    // Claude Code notes the last prompt in a row of its own, however far back it was sent
    if (!line.includes('"user"') && !line.includes('"last-prompt"')) continue
    try {
      const row = JSON.parse(line) as {
        type?: string; lastPrompt?: unknown; isMeta?: boolean; isSidechain?: boolean
        message?: { content?: unknown }
      }
      const isNote = row.type === 'last-prompt' && typeof row.lastPrompt === 'string'
      if (!isNote && (row.type !== 'user' || row.isMeta === true || row.isSidechain === true)) continue
      const content = isNote ? row.lastPrompt : row.message?.content
      const text = typeof content === 'string' ? content
        : Array.isArray(content)
          ? (content as { type?: string; text?: string }[])
            .filter(b => b.type === 'text').map(b => b.text ?? '').join(' ')
          : ''
      // what Claude Code puts in by itself is wrapped in tags
      const said = text.replace(/<([a-z-]+)[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/\s+/g, ' ').trim()
      if (said !== '' && !said.startsWith('[Request interrupted')) return said.slice(0, 200)
    } catch { /* a row that was cut */ }
  }
  return ''
}

const spent = (ms: number): string => {
  const m = Math.floor(ms / 60000)
  return m < 1 ? '<1m' : m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h ${m % 60}m`
    : `${Math.floor(m / 1440)}d`
}
/** A text in exactly this many columns, cut or filled. */
export function fit(text: string, width: number): string {
  if (width <= 0) return ''
  if (widthOf(text) <= width) return text + ' '.repeat(width - widthOf(text))
  let kept = '', wide = 1
  for (const ch of text) {
    wide += widthOf(ch)
    if (wide > width) break
    kept += ch
  }
  return `${kept}…` + ' '.repeat(Math.max(0, width - widthOf(kept) - 1))
}

/** A path too long for its place keeps its end, which says which folder it is. */
export function ending(text: string, width: number): string {
  if (widthOf(text) <= width) return text
  let kept = '', wide = 1
  for (const ch of [...text].reverse()) {
    wide += widthOf(ch)
    if (wide > width) break
    kept = ch + kept
  }
  return `…${kept}`
}

export type Segment = {
  text: string; color: string; isBold?: boolean; backgroundColor?: string
  /** What a click on it does. */
  does?: 'open' | 'stop'
}
export type Line = { id: string | null; segments: Segment[] }
export type View = { selected: string | null; asking: string | null; top: number }
const HEAD = 2, FOOT = 2, PICKED = '#2d3450'

/** The sessions as lines for a pane of this size, and how far they are scrolled. */
export function laid(
  { procs, now, note }: { procs: readonly Proc[]; now: number; note: string },
  view: View, columns: number, rows: number,
): { lines: Line[]; top: number } {
  const tall = rows - HEAD - FOOT >= procs.length * 2 ? 2 : 1
  const room = Math.max(1, Math.floor((rows - HEAD - FOOT - (tall === 1 ? 1 : 0)) / tall))
  const chosen = procs.findIndex(p => p.id === view.selected)
  const at = chosen >= 0 ? chosen : view.top // with none chosen it stays where it is
  const top = Math.max(0, Math.min(view.top, at, procs.length - room), at - room + 1)
  const working = procs.filter(p => p.status === 'busy').length
  const lines: Line[] = [
    { id: null, segments: [
      { text: ' Sessions on this machine', color: C.torii, isBold: true },
      { text: `  ${procs.length} running · ${working} at work`, color: C.faint },
    ] },
    { id: null, segments: [] },
  ]
  // marker 2, number 4, where 11, state, memory 8; the rest for the name and the folder
  const wide = columns >= 80 ? 20 : 15, rest = Math.max(16, columns - 26 - wide)
  const named = Math.ceil(rest * 0.58), folder = rest - named
  for (const proc of procs.slice(top, top + room)) {
    const isPicked = proc.id === view.selected, back = isPicked ? { backgroundColor: PICKED } : {}
    const [dot, state, tone] = proc.isStopping ? ['◌', 'stopping', C.torii]
      : proc.status === 'busy' ? ['●', 'working', C.gold]
        : proc.status === 'waiting' ? ['●', 'needs you', C.sakura] : ['○', 'resting', C.faint]
    const name = `${proc.name}${proc.isOwn ? ' (this window)' : ''}`
    const cell = (text: string, color: string, isBold = false): Segment =>
      ({ text, color, ...(isBold ? { isBold } : {}), ...back })
    lines.push({ id: proc.id, segments: [
      cell(isPicked ? '▸ ' : '  ', C.gold),
      cell(fit(String(proc.number), 4), C.faint),
      cell(fit(proc.isBackground ? 'background' : 'window', 11), proc.isBackground ? C.sakura : C.soft),
      cell(`${fit(name, named - 1)} `, C.text, isPicked),
      cell(`${fit(ending(proc.place, folder - 1), folder - 1)} `, C.faint),
      cell(`${fit(`${dot} ${state} ${proc.since > 0 ? spent(now - proc.since) : ''}`, wide - 1)} `, tone),
      cell(fit(proc.memory > 0 ? `${Math.round(proc.memory / 1024)} MB` : '–', 8), C.soft),
    ] })
    const acts: Segment[] = !isPicked || proc.isOwn ? [] : view.asking === proc.id
      ? [{ text: ' stop it? press k again, any other key keeps it ', color: C.torii, isBold: true,
        does: 'stop' }]
      : [{ text: '[ open ]', color: C.gold, isBold: true, does: 'open' },
        { text: '  ', color: C.faint },
        { text: '[ stop ]', color: C.torii, isBold: true, does: 'stop' }]
    const about = proc.needs !== '' ? `waits for you: ${proc.needs}`
      : proc.asked !== '' ? `asked: ${proc.asked}` : ''
    if (tall === 2) {
      const taken = acts.reduce((n, a) => n + widthOf(a.text), 0)
      lines.push({ id: proc.id, segments: [
        { text: `      ${fit(about, columns - 8 - taken)} `, color: C.line }, ...acts,
      ] })
    } else if (isPicked) lines.push({ id: proc.id, segments: [{ text: '      ', color: C.line }, ...acts] })
  }
  if (procs.length === 0) lines.push({ id: null, segments: [{ text: '  Nothing runs.', color: C.faint }] })
  while (lines.length < rows - FOOT) lines.push({ id: null, segments: [] })
  const more = procs.length > room ? ` · ${top + 1}-${Math.min(procs.length, top + room)}` : ''
  lines.push({ id: null, segments: [{ text: fit(` ${note}`, columns - 1), color: C.gold }] })
  lines.push({ id: null, segments: [{
    text: fit(` ↑↓ choose · Enter open · k stop · r read again · Esc close${more}`, columns - 1),
    color: C.line,
  }] })
  return { lines, top }
}
