// The training hall on its own, filling a terminal: it watches the Claude Code windows that are open and
// changes nothing of them. Pictures go by the kitty graphics protocol, tile by tile as they change, and the
// words lie over them as characters.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { plates, standing } from '../hooks/dojo/hall'
import type { Plate } from '../hooks/dojo/hall'
import { widthOf } from '../hooks/dojo/page'
import { advance, cast, greet, please, resettle, scene, touched } from '../hooks/hall/cast'
import type { Guest } from '../hooks/hall/cast'
import { news } from '../hooks/hall/deeds'
import { hourOf } from '../hooks/hall/garden'
import type { Hour } from '../hooks/hall/garden'
import { build, put } from '../hooks/hall/show'
import type { Show } from '../hooks/hall/show'
import { words } from '../hooks/hall/words'
import { SEASONS, seasonOf } from '../hooks/season'
import { shaped } from '../hooks/taste'
import type { Choices, Hall } from '../types'
import { CONFIG, guestsOf, sessions, Watch } from './feed'
import type { Session } from './feed'

const STEP_MS = 125
const SCAN_MS = 1000, FEED_MS = 400, CHOICES_MS = 3000
const LEAST = { columns: 30, rows: 10 }
const ID = 0x5d0000 + ((process.pid & 0xff) << 8) // the pictures' own numbers
const TORII = '#f4795b', GOLD = '#ffd98a', FAINT = '#8b86a0', TEXT = '#e8e4f0', GREEN = '#a6e3a1', AMBER = '#ffb35c'
const HOURS: readonly (Hour | null)[] = [null, 'day', 'dusk', 'night', 'dawn']

const { stdin, stdout } = process
const HELP = `dojo: the training hall of the flow mod, watching your open Claude Code windows.

  q, Esc    leave            1-9, Tab  watch another window    0  follow whoever works
  t         change the light mouse     point to read more, click to say hello

Give Claude its work in another terminal, or start it with \`claude --dojo\`.`

if (process.argv.includes('--help') || process.argv.includes('-h')) { console.log(HELP); process.exit(0) }
if (!stdin.isTTY || !stdout.isTTY) { console.error('dojo needs a terminal to draw in'); process.exit(1) }

const paint = (color: string, text: string, isBold = false) =>
  `\x1b[${isBold ? '1;' : ''}38;2;${[1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)).join(';')}m${text}\x1b[0m`
const back = (color: string) => `\x1b[48;2;${[1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)).join(';')}m`
const at = (column: number, row: number) => `\x1b[${row + 1};${column + 1}H`
/** A line cut to what fits, counted as the terminal counts. */
function fit(text: string, width: number): string {
  let kept = '', wide = 0
  for (const ch of text) { wide += widthOf(ch); if (wide > width) break; kept += ch }
  return kept
}

// ---- the terminal -------------------------------------------------------------------------------

let cell = { width: 9, height: 20 }
let isEntered = false
let isBlocked = false // the terminal has not taken the last frame yet

function leave(code = 0, message = ''): never {
  if (isEntered) {
    let out = ''
    for (let i = 0; i < 256; i++) out += `\x1b_Ga=d,d=I,i=${ID + i},q=2\x1b\\`
    stdout.write(`${out}\x1b[?1003l\x1b[?1006l\x1b[?1004l\x1b[0m\x1b[?25h\x1b[?1049l`)
  }
  if (stdin.isTTY) stdin.setRawMode(false)
  if (message !== '') console.error(message)
  process.exit(code)
}

/** Asks the terminal whether it shows pictures, and how large one of its cells is. */
function ask(): Promise<boolean> {
  return new Promise(done => {
    let got = ''
    const finish = () => {
      clearTimeout(late)
      stdin.off('data', hear)
      const size = /\x1b\[6;(\d+);(\d+)t/.exec(got)
      if (size) cell = { height: Number(size[1]) || cell.height, width: Number(size[2]) || cell.width }
      done(/\x1b_Gi=31;OK/.test(got))
    }
    const hear = (data: Buffer) => { got += data.toString('latin1'); if (/\x1b\[\?[\d;]*c/.test(got)) finish() }
    const late = setTimeout(finish, 1500)
    stdin.on('data', hear)
    stdout.write('\x1b[16t\x1b_Gi=31,s=1,v=1,a=q,t=d,f=24;AAAA\x1b\\\x1b[c')
  })
}

type Tile = Show['tiles'][number]
const TOP = 1 // rows above the hall
function picture(tile: Tile, index: number): string {
  let out = at(tile.column, tile.row + TOP)
  for (let i = 0; i < tile.png.length; i += 4096) {
    const more = i + 4096 < tile.png.length ? 1 : 0
    const keys = i === 0 ? `a=T,f=100,q=2,C=1,z=-1500000000,i=${ID + index},p=1,c=${tile.columns},r=${tile.rows},m=${more}` : `m=${more},q=2`
    out += `\x1b_G${keys};${tile.png.slice(i, i + 4096)}\x1b\\`
  }
  return out
}

// ---- what is watched ----------------------------------------------------------------------------

let list: Session[] = []
let watch: Watch | null = null
let pinned: string | null = null
let guests: Guest[] = []
let choices: Choices = shaped(undefined)

function chosen(): Choices {
  try {
    const dir = join(CONFIG, 'plugins', 'store')
    const name = readdirSync(dir).find(n => /^flow_.*\.json$/.test(n))
    return shaped(name === undefined ? undefined : (JSON.parse(readFileSync(join(dir, name), 'utf8')) as { choices?: unknown }).choices)
  } catch {
    return choices
  }
}

/** Whoever the person picked; else it stays with one who works, goes to one who does, or keeps the last. */
function follow(): string | null {
  if (pinned !== null && list.some(s => s.id === pinned)) return pinned
  pinned = null
  const current = list.find(s => s.id === watch?.id)
  if (current && current.status !== 'idle') return current.id
  const busy = list.filter(s => s.status !== 'idle').sort((a, b) => b.since - a.since)[0]
  return busy?.id ?? current?.id ?? [...list].sort((a, b) => Math.max(b.asked, b.since) - Math.max(a.asked, a.since))[0]?.id ?? null
}

function turnTo(id: string | null): void {
  if (id === (watch?.id ?? null)) return
  watch = id === null ? null : new Watch(id)
  if (id === null) Object.assign(news, { deeds: [], claude: 'idle', needs: null })
  on = cast()
  if (show !== null) { resettle(on, show); put(show, scene(on, show)) }
  scannedAt = fedAt = 0
  isDirty = true
}

// ---- the hall -----------------------------------------------------------------------------------

let show: Show | null = null
let on = cast()
let light: Hour | null = null
let pointed: string | null = null
let said: Hall | null = null
let shown: Plate[] = []
let head = '', foot = '', told = ''
let tabs: { id: string; from: number; to: number }[] = []
let isDirty = true // everything is drawn anew
let isAway = false
let scannedAt = 0, fedAt = 0, chosenAt = 0
let timer: NodeJS.Timeout | undefined

const season = () => (choices.season === 'auto' || choices.season === 'off' ? seasonOf(new Date().getMonth()) : choices.season)
const outfit = () => (choices.outfit === 'auto' ? SEASONS[seasonOf(new Date().getMonth())].outfit : choices.outfit)

function header(columns: number): string {
  let out = paint(TORII, ' 道場 Dojo ', true), x = 11
  tabs = []
  if (list.length === 0) return out + paint(FAINT, fit('  no Claude Code window yet: start `claude`, or `claude --dojo`', columns - x))
  list.slice(0, 9).forEach((session, i) => {
    const isWatched = session.id === watch?.id
    const same = list.filter(s => s.folder === session.folder).length > 1 && session.title !== ''
    const name = fit(same ? session.title : session.folder, 24), mark = session.status === 'busy' ? '●' : session.status === 'waiting' ? '?' : '○'
    const wide = widthOf(` ${i + 1} ${mark} ${name} `)
    if (x + wide > columns) return
    tabs.push({ id: session.id, from: x, to: x + wide })
    out += ` ${paint(FAINT, `${i + 1}`)} ${paint(session.status === 'busy' ? GREEN : session.status === 'waiting' ? AMBER : FAINT, mark)} ${paint(isWatched ? GOLD : FAINT, name, isWatched)} `
    x += wide
  })
  return out
}

function footer(words: Hall, columns: number): string {
  const { text, color } = standing(words, Date.now(), Math.floor(Date.now() / 1000) % 2 === 0)
  const hint = `${pinned === null ? '' : '0 follow · '}t light · q quit `
  const left = fit(` ${watch === null ? 'The ninja trains by itself' : text}`, columns - widthOf(hint) - 1)
  return paint(color, left) + ' '.repeat(Math.max(1, columns - widthOf(left) - widthOf(hint))) + paint(FAINT, hint)
}

/** One step of the hall, and whatever of it looks different now. */
function frame(steps: number): void {
  const columns = stdout.columns, rows = stdout.rows - TOP - 1, now = Date.now()
  if (columns < LEAST.columns || rows < LEAST.rows) {
    if (isDirty) stdout.write(`\x1b[2J${at(0, 0)}${paint(FAINT, fit('Make the window larger', columns))}`)
    isDirty = false
    show = null
    return
  }
  const hour = light ?? hourOf(new Date().getHours()), size = { columns, rows, cell }
  let out = ''
  if (show === null || isDirty || show.hour !== hour || show.season !== season() || JSON.stringify(show.size) !== JSON.stringify(size)) {
    show = build(size, hour, season())
    resettle(on, show)
    put(show, scene(on, show))
    out += '\x1b[2J' // takes the old pictures and words with it
    out += show.tiles.map(picture).join('')
    shown = []
    head = foot = told = ''
    isDirty = false
  }
  for (let i = 0; i < steps; i++) advance(on, show, news, outfit(), choices.pets, guests)
  for (const tile of put(show, scene(on, show))) out += picture(tile, show.tiles.indexOf(tile))

  said = words(on, show, news, now, pointed)
  const next = plates(said, columns), text = JSON.stringify(next)
  if (text !== told) {
    for (const old of shown) out += at(old.x, old.y + TOP) + '\x1b[0m' + ' '.repeat(old.columns)
    for (const plate of next) out += at(plate.x, plate.y + TOP) + back(plate.backgroundColor) + paint(plate.color, plate.text, plate.isBold)
    shown = next
    told = text
  }
  const top = header(columns), bottom = footer(said, columns)
  if (top !== head) { out += at(0, 0) + '\x1b[2K' + top; head = top }
  if (bottom !== foot) { out += at(0, stdout.rows - 1) + '\x1b[2K' + bottom; foot = bottom }
  if (out !== '') isBlocked = !stdout.write(`\x1b[?2026h${out}\x1b[?2026l`)
}

function tick(): void {
  const now = Date.now()
  if (now - chosenAt >= CHOICES_MS) { choices = chosen(); chosenAt = now }
  if (now - scannedAt >= SCAN_MS) {
    list = sessions()
    turnTo(follow())
    guests = guestsOf(list, watch?.id ?? null)
    scannedAt = now
  }
  if (watch !== null && now - fedAt >= FEED_MS) {
    const session = list.find(s => s.id === watch?.id)
    if (session) watch.read(session)
    fedAt = now
  }
  // a quiet hall, or one in a window that is not looked at, gets fewer pictures at the same pace
  const isBusy = news.claude === 'working' || news.helpers.size > 0 || guests.some(g => g.status === 'busy')
  const steps = isAway ? 4 : isBusy ? 1 : 2
  if (!isBlocked) frame(steps)
  timer = setTimeout(safely, steps * STEP_MS)
}
function safely(): void {
  try { tick() } catch (error) { leave(1, String((error as Error).stack ?? error)) }
}
/** Draws at once, for something the person did. */
function soon(): void {
  clearTimeout(timer)
  timer = setTimeout(safely, 10)
}

// ---- the person ---------------------------------------------------------------------------------

function pin(id: string | undefined): void {
  if (id === undefined) return
  pinned = id
  turnTo(id)
  soon()
}

/** Who or what is under a column and row of the hall. */
const under = (column: number, row: number) =>
  said?.labels.find(l => (row === l.y && column >= l.x && column < l.x + l.columns) || (column >= l.spot.x && column < l.spot.x + l.spot.columns && row >= l.spot.y && row < l.spot.y + l.spot.rows))

function mouse(button: number, column: number, row: number, isDown: boolean): void {
  const isMove = (button & 32) !== 0
  if (row === 0) {
    if (!isMove && isDown) pin(tabs.find(t => column >= t.from && column < t.to)?.id)
    return
  }
  const y = row - TOP
  if (isMove) {
    const id = under(column, y)?.id ?? null
    if (id !== pointed) { pointed = id; soon() }
    return
  }
  if (!isDown || (button & 3) !== 0 || show === null) return
  const who = touched(on, ((column + 0.5) * show.size.cell.width) / show.scale, ((y + 0.5) * show.size.cell.height) / show.scale)
  if (who === null) return
  if (!('who' in who)) please(on, who.name)
  else if (who.who === 'guest') pin(who.id)
  else greet(on, who)
}

const INPUT = /\x1b\[<(\d+);(\d+);(\d+)([Mm])|\x1b\[([IO])|\x1b\[6;(\d+);(\d+)t|\x1b_G[^\x1b]*\x1b\\|\x1b\[[\d;?<>]*[A-Za-z~]|\x1b.|[\s\S]/g

function heard(data: Buffer): void {
  for (const found of data.toString('utf8').matchAll(INPUT)) {
    const [key, button, column, row, press, focus, high, wide] = found
    if (button !== undefined) mouse(Number(button), Number(column) - 1, Number(row) - 1, press === 'M')
    else if (focus !== undefined) { isAway = focus === 'O'; soon() }
    else if (high !== undefined) { if (Number(high) > 0 && Number(wide) > 0) { cell = { height: Number(high), width: Number(wide) }; isDirty = true; soon() } }
    else if (key === 'q' || key === '\x1b' || key === '\x03' || key === '\x04') leave()
    else if (key === 't') { light = HOURS[(HOURS.indexOf(light) + 1) % HOURS.length] ?? null; soon() }
    else if (key === '0') { pinned = null; scannedAt = 0; soon() }
    else if (/^[1-9]$/.test(key)) pin(list[Number(key) - 1]?.id)
    else if (key === '\t') pin(list[(list.findIndex(s => s.id === watch?.id) + 1) % Math.max(1, list.length)]?.id)
  }
}

// ---- start --------------------------------------------------------------------------------------

stdin.setRawMode(true)
stdin.resume()
if (!(await ask())) leave(1, process.env.TMUX ? 'dojo cannot draw inside tmux: run it in a kitty or Ghostty window of its own' : 'This terminal does not show pictures: dojo needs kitty, Ghostty or another with the kitty graphics protocol')
stdout.write('\x1b[?1049h\x1b[?25l\x1b[?1003h\x1b[?1006h\x1b[?1004h')
isEntered = true
stdin.on('data', heard)
stdout.on('drain', () => { isBlocked = false })
// the cells may have another size after a change of font: they are asked for again
stdout.on('resize', () => { isDirty = true; stdout.write('\x1b[16t'); soon() })
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, () => leave())
safely()
