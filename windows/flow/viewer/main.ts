// The training hall on its own, filling a terminal: every Claude Code window that is open trains in the one
// hall, and nothing of them is changed. Pictures go by the kitty graphics protocol, or as sixels where the
// terminal knows only those (Windows Terminal), tile by tile as they change, and the words on the board lie
// over them as characters.
import { plates, standing } from '../hooks/dojo/hall'
import type { Plate } from '../hooks/dojo/hall'
import { spotAt, widthOf } from '../hooks/dojo/page'
import type { Page, Way } from '../hooks/dojo/page'
import { placed, tabAt } from '../hooks/dojo/tabs'
import type { Placed } from '../hooks/dojo/tabs'
import { doorOf, nextArea } from '../hooks/hall/areas'
import {
  advance, anew, carry, cast, grabbed, greet, lift, please, putDown, resettle, scene, touched,
} from '../hooks/hall/cast'
import { atWar } from '../hooks/hall/clans'
import type { Clan } from '../hooks/hall/clans'
import { hourOf } from '../hooks/hall/garden'
import type { Hour } from '../hooks/hall/garden'
import { build, isSamePlace, put } from '../hooks/hall/show'
import type { Show } from '../hooks/hall/show'
import { sixel } from '../hooks/hall/sixel'
import { isNamed, SHARED, tabsOf, venueBeside, venueFor, venuesOf } from '../hooks/hall/venues'
import type { Venue } from '../hooks/hall/venues'
import { tags, words } from '../hooks/hall/words'
import { filled } from '../hooks/mascot/field'
import { runs } from '../hooks/mascot/sprite'
import { SEASONS, seasonOf } from '../hooks/season'
import { has, shaped } from '../hooks/taste'
import type { Choices, Hall } from '../types'
import { chooser } from './choose'
import { clans as open, end, stored } from './feed'

const STEP_MS = 125
const FEED_MS = 500, CHOICES_MS = 3000
const BESIDE_MS = 700 // between two looks at whether it is still wanted beside a chat
const LEAST = { columns: 30, rows: 10 }
const ID = 0x5d0000 + ((process.pid & 0xff) << 8) // the pictures' own numbers
const TORII = '#f4795b', FAINT = '#8b86a0'
const HOURS: readonly (Hour | null)[] = [null, 'day', 'dusk', 'night', 'dawn']

const { stdin, stdout } = process
const HELP = `dojo: the training hall of the flow mod. Every open Claude Code window has its ninja in it, with a number
and a color of its own; whoever it sends out wears the same. A window that is at war (/dojo war)
has a camp of its own: while there is one, you choose first which dojo to look at.

  q, Esc    leave       t  change the light       mouse  point to read more, click to say hello
  y         the yard, where those go who find no room indoors (or click the signpost)
  Tab, d    the next dojo, where there is a war (or click its tab); m  choose anew
  drag      a window's ninja out through the sliding door, to stop its session (its talk is kept)

Give Claude its work in another terminal, or start it with \`claude --dojo\`.`

if (process.argv.includes('--help') || process.argv.includes('-h')) { console.log(HELP); process.exit(0) }
// opened by /dojo dock on Windows (hooks/beside.ts): it goes with that Claude Code, or when it is told to
const besideAt = process.argv.indexOf('--beside')
const host = besideAt < 0 ? null
  : { pid: Number(process.argv[besideAt + 1]), stamp: Number(process.argv[besideAt + 2]) }
function isWanted(): boolean {
  if (host === null) return true
  try { process.kill(host.pid, 0) } catch { return false }
  return stored()[`beside/${host.pid}`] === host.stamp
}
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
let way: 'kitty' | 'sixel' = 'kitty' // how the terminal takes its pictures
let isEntered = false
let isBlocked = false // the terminal has not taken the last frame yet

function leave(code = 0, message = ''): never {
  if (isEntered) {
    let out = ''
    if (way === 'kitty') for (let i = 0; i < 256; i++) out += `\x1b_Ga=d,d=I,i=${ID + i},q=2\x1b\\`
    stdout.write(`${out}\x1b[?1003l\x1b[?1006l\x1b[?1004l\x1b[0m\x1b[?25h\x1b[?1049l`)
  }
  if (stdin.isTTY) stdin.setRawMode(false)
  if (message !== '') console.error(message)
  process.exit(code)
}

/** Asks the terminal how it shows pictures, if it does, and how large one of its cells is. */
function ask(): Promise<typeof way | null> {
  return new Promise(done => {
    let got = ''
    const finish = () => {
      clearTimeout(late)
      stdin.off('data', hear)
      const size = /\x1b\[6;(\d+);(\d+)t/.exec(got)
      if (size) cell = { height: Number(size[1]) || cell.height, width: Number(size[2]) || cell.width }
      const can = /\x1b\[\?([\d;]*)c/.exec(got)?.[1]?.split(';') ?? []
      done(/\x1b_Gi=31;OK/.test(got) ? 'kitty' : can.includes('4') ? 'sixel' : null)
    }
    const hear = (data: Buffer) => { got += data.toString('latin1'); if (/\x1b\[\?[\d;]*c/.test(got)) finish() }
    const late = setTimeout(finish, 1500)
    stdin.on('data', hear)
    stdout.write('\x1b[16t\x1b_Gi=31,s=1,v=1,a=q,t=d,f=24;AAAA\x1b\\\x1b[c')
  })
}

type Tile = Show['tiles'][number]
const TOP = 1 // rows above the hall
// beneath the words and the color behind them; Rio shows nothing that lies so deep
const DEPTH = process.env.TERM_PROGRAM === 'rio' ? -1 : -1500000000
function picture(tile: Tile, index: number): string {
  let out = at(tile.column + (show?.left ?? 0), tile.row + TOP + (show?.top ?? 0))
  if (way === 'sixel') return out + tile.png
  for (let i = 0; i < tile.png.length; i += 4096) {
    const more = i + 4096 < tile.png.length ? 1 : 0
    const keys = i === 0 ? `a=T,f=100,q=2,C=1,z=${DEPTH},i=${ID + index},p=1,c=${tile.columns},r=${tile.rows},m=${more}` : `m=${more},q=2`
    out += `\x1b_G${keys};${tile.png.slice(i, i + 4096)}\x1b\\`
  }
  return out
}

// ---- who is in it -------------------------------------------------------------------------------

let clans: Clan[] = [] // all that are open
let wanted: string | null = null // the dojo that was chosen
let place: Venue = { id: SHARED, clans: [] } // the one that is looked at
let isChoosing = false
let sheet: Page | null = null // the page to choose on, as it was last drawn
let lines: string[] = []
let focus: string | null = null
let ways: Placed[] = [] // the tabs in the first line
let choices: Choices = shaped(undefined)

function chosen(): Choices {
  return shaped(stored().choices)
}

// ---- the hall -----------------------------------------------------------------------------------

let show: Show | null = null
let on = cast()
let light: Hour | null = null
let view = 0 // the place looked at: 0 indoors, then the yards
let pointed: string | null = null
let said: Hall | null = null
let shown: Plate[] = []
let head = '', foot = '', told = ''
let isDirty = true // everything is drawn anew
let isAway = false
let fedAt = 0, chosenAt = 0, askedAt = 0
// the window's ninja the mouse is down on, and what was last done to a session, told for a while
let held: { id: string; column: number; row: number } | null = null
let notice = { text: '', until: 0 }
let isReading = false
let timer: NodeJS.Timeout | undefined

const season = () => (choices.season === 'auto' || choices.season === 'off' ? seasonOf(new Date().getMonth()) : choices.season)
const outfit = () => (choices.outfit === 'auto' ? SEASONS[seasonOf(new Date().getMonth())].outfit : choices.outfit)

const TITLE = ' 道場 Dojo '
function header(columns: number): string {
  const all = venuesOf(clans, on.isWarShown)
  const from = widthOf(TITLE) + 1
  ways = placed(tabsOf(all, place.id), columns - from - 1).map(tab => ({ ...tab, x: tab.x + from }))
  if (ways.length > 0) {
    let out = paint(TORII, TITLE, true), x = from - 1
    for (const { x: to, columns: wide, text, color, backgroundColor, isBold } of ways) {
      const behind = backgroundColor === undefined ? '' : back(backgroundColor)
      out += ' '.repeat(to - x) + behind + paint(color, text, isBold)
      x = to + wide
    }
    const hint = 'Tab next · m choose ', free = columns - x - widthOf(hint)
    return free > 2 ? out + ' '.repeat(free) + paint(FAINT, hint) : out
  }
  const working = clans.filter(c => c.news.claude === 'working').length
  const count = clans.length === 0 ? 'no Claude Code window yet: start `claude`, or `claude --dojo`'
    : `${clans.length} ${clans.length === 1 ? 'window' : 'windows'} · ${working} at work`
  return paint(TORII, TITLE, true) + paint(FAINT, fit(`  ${count}`, columns - 11))
}

function footer(words: Hall, columns: number): string {
  const { text, color } = standing(words, Date.now(), Math.floor(Date.now() / 1000) % 2 === 0)
  const hint = has(choices, 'send') ? 'drag out to stop · y yard · q quit ' : 'y dojo/yard · t light · q quit '
  const told = Date.now() < notice.until ? notice.text : clans.length === 0 ? 'Nobody trains yet' : text
  const left = fit(` ${told}`, columns - widthOf(hint) - 1)
  return paint(color, left) + ' '.repeat(Math.max(1, columns - widthOf(left) - widthOf(hint))) + paint(FAINT, hint)
}

/** Goes to where the person wants to look, or to where there is still something to see. */
function settle(): void {
  on.isWarShown = has(choices, 'war')
  const all = venuesOf(clans, on.isWarShown)
  if (isChoosing && all.every(v => v.id === SHARED)) enter(null) // every war is over
  const next = venueFor(all, wanted)
  wanted = next.id // it stays there, whoever comes meanwhile
  if (next.id !== place.id) { view = 0; pointed = null }
  place = next
  on.isNamed = isNamed(all, next.id)
}
/** Into this dojo, as somebody who has just come. */
function enter(id: string | null): void {
  const isOther = isChoosing || (id !== null && id !== place.id)
  isChoosing = false
  sheet = null
  if (!isOther) return
  wanted = id
  release()
  anew(on)
  settle()
  isDirty = true
  soon()
}
/** The dojo after this one, or before it. */
const beside = (by: 1 | -1) => venueBeside(venuesOf(clans, on.isWarShown), place.id, by)
function chooseAnew(): void {
  if (venuesOf(clans, on.isWarShown).every(v => v.id === SHARED)) return
  isChoosing = isDirty = true
  focus = place.id
  held = null
  soon()
}

/** The page to choose on: only the lines that have changed are written. */
function choose(): void {
  const { columns, rows } = stdout, all = venuesOf(clans, on.isWarShown)
  if (!all.some(v => v.id === focus)) focus = all.find(v => v.id !== SHARED)?.id ?? SHARED
  const now = Date.now(), tick = Math.floor(now / STEP_MS)
  sheet = chooser(all, { columns, rows, focus, tick, now, outfit: outfit() })
  let out = ''
  if (isDirty) { out += '\x1b[2J'; lines = []; show = null }
  isDirty = false
  sheet.sheet.forEach((row, y) => {
    const line = runs(filled(row)).map(({ text, color, backgroundColor, bold }) => {
      const behind = backgroundColor === undefined ? '' : back(backgroundColor)
      return behind + (color === undefined ? `${text}\x1b[0m` : paint(color, text, bold))
    }).join('')
    if (lines[y] === line) return
    lines[y] = line
    out += `${at(0, y)}\x1b[2K${line}`
  })
  if (out !== '') isBlocked = !stdout.write(`\x1b[?2026h${out}\x1b[?2026l`)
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
  if (isChoosing) { choose(); return }
  const hour = light ?? hourOf(new Date().getHours()), size = { columns, rows, cell }
  const seen = place.clans
  const isWar = on.isWarShown && atWar(seen)
  let out = ''
  const isReshaped = show === null || show.hour !== hour || show.season !== season() || show.isWar !== isWar || JSON.stringify(show.region) !== JSON.stringify(size)
  if (isReshaped || isDirty || show?.area !== view) {
    const isMoved = !isSamePlace(size, show)
    show = build(size, hour, season(), view, isWar, show, way === 'sixel' ? sixel : undefined)
    if (isMoved) resettle(on, show)
    put(show, scene(on, show), tags(on, show, seen, now, pointed))
    out += '\x1b[2J' // takes the old pictures and words with it
    out += show.tiles.map(picture).join('')
    shown = []
    head = foot = told = ''
    isDirty = false
  }
  for (let i = 0; i < steps; i++) advance(on, show, seen, outfit(), choices.pets)
  const changed = put(show, scene(on, show), tags(on, show, seen, now, pointed))
  for (const tile of changed) out += picture(tile, show.tiles.indexOf(tile))

  said = words(on, show, seen, now, pointed)
  const next = plates(said), text = JSON.stringify(next)
  // a sixel takes the place of the words it is drawn over, and words that of the sixel
  const isFlat = way === 'sixel'
  if (text !== told || (isFlat && changed.length > 0)) {
    const { left, top } = show
    if (text !== told) for (const old of shown) out += at(old.x + left, old.y + TOP + top) + (isFlat ? back(old.backgroundColor) : '\x1b[0m') + ' '.repeat(old.columns) + '\x1b[0m'
    for (const plate of next) out += at(plate.x + left, plate.y + TOP + top) + back(plate.backgroundColor) + paint(plate.color, plate.text, plate.isBold)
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
  if (now - askedAt >= BESIDE_MS) { askedAt = now; if (!isWanted()) leave() }
  if (now - chosenAt >= CHOICES_MS) { choices = chosen(); chosenAt = now }
  if (!isReading && now - fedAt >= FEED_MS) {
    isReading = true
    fedAt = now
    open(now).then(found => { clans = found }, () => {}).finally(() => { isReading = false })
  }
  // a quiet hall, or one in a window that is not looked at, gets fewer pictures at the same pace
  settle()
  const isBusy = place.clans.some(c => c.news.claude === 'working' || c.news.helpers.size > 0)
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

/** Who or what is under a column and row of the hall. */
const under = (column: number, row: number) =>
  said?.labels.find(l => (row === l.y && column >= l.x && column < l.x + l.columns) || (column >= l.spot.x && column < l.spot.x + l.spot.columns && row >= l.spot.y && row < l.spot.y + l.spot.rows))

function walk(): void {
  view = nextArea(on.people, view)
  pointed = null
  soon()
}

function mouse(button: number, column: number, row: number, isDown: boolean): void {
  const isMove = (button & 32) !== 0
  const isLeft = (button & (3 | 64 | 128)) === 0 // the wheel is no click
  if (isChoosing) {
    const id = sheet === null ? null : spotAt(sheet.spots, column, row)
    if (id === null) return
    if (isMove) { if (id !== focus) { focus = id; soon() } }
    else if (isDown && isLeft) enter(id)
    return
  }
  if (show === null) return
  const x = column - (show.left ?? 0), y = row - TOP - (show.top ?? 0) // of the picture
  const px = ((x + 0.5) * show.size.cell.width) / show.scale.x
  const py = ((y + 0.5) * show.size.cell.height) / show.scale.y
  if (!isDown && !isMove) { release(); return }
  if (isMove && held !== null && isLeft) {
    if (on.carried === null) {
      if (column === held.column && row === held.row) return
      if (!has(choices, 'send')) { held = null; return }
      lift(on, held.id)
    }
    carry(on, show, px, py)
    soon()
    return
  }
  if (row === 0) {
    const id = isMove || !isDown || !isLeft ? null : tabAt(ways, column)
    if (id !== null) enter(id)
    return
  }
  if (isMove) {
    const id = under(x, y)?.id ?? null
    if (id !== pointed) { pointed = id; soon() }
    return
  }
  if (!isDown || !isLeft) return
  release() // one whose release was never heard
  const door = doorOf(on, show)
  if (px >= door.x - 2 && px < door.x + door.width + 2 && py >= door.y - 2 && py < door.y + door.height + 4) { walk(); return }
  const who = touched(on, px, py, show.area)
  if (who === null) return
  if (!('who' in who)) please(on, who.name)
  else if (who.who === 'master') held = { id: (grabbed(on, px, py, show.area) ?? who).id, column, row }
  else greet(on, who)
}

/** The mouse is let go: out of the door a session ends; on the spot it was only a click. */
function release(): void {
  const was = held
  held = null
  if (show === null) return
  if (on.carried === null) {
    const person = on.people.find(p => p.id === was?.id)
    if (person) greet(on, person)
    return
  }
  const clan = clans.find(c => c.id === on.carried?.id)
  const id = putDown(on, show)
  soon()
  if (id === null || clan === undefined) return
  const name = `${clan.number} ${clan.name}`
  notice = { text: `Stopping ${name}…`, until: Date.now() + 8000 }
  end(id).then(isDone => {
    if (!isDone) on.sent.delete(id)
    const text = isDone ? `Stopped ${name} · claude --resume keeps its talk` : `Could not stop ${name}`
    notice = { text, until: Date.now() + 6000 }
  }, () => {})
}

const WAYS: Record<string, Way> = {
  '\x1b[A': 'up', '\x1b[B': 'down', '\x1b[C': 'down', '\x1b[D': 'up', k: 'up', j: 'down',
  '\t': 'down', '\x1b[Z': 'up',
}
/** A key on the page where one chooses. */
function chosenBy(key: string): void {
  const all = venuesOf(clans, on.isWarShown), way = WAYS[key]
  if (key === '\r' || key === ' ') { enter(focus); return }
  const nth = all[Number(key) - 1]
  if (nth !== undefined) { enter(nth.id); return }
  if (way === undefined) return
  const next = all[all.findIndex(v => v.id === focus) + (way === 'up' ? -1 : 1)]
  if (next !== undefined) { focus = next.id; soon() }
}

const INPUT = /\x1b\[<(\d+);(\d+);(\d+)([Mm])|\x1b\[([IO])|\x1b\[6;(\d+);(\d+)t|\x1b_G[^\x1b]*\x1b\\|\x1b\[[\d;?<>]*[A-Za-z~]|\x1b.|[\s\S]/g

function heard(data: Buffer): void {
  for (const found of data.toString('utf8').matchAll(INPUT)) {
    const [key, button, column, row, press, focus, high, wide] = found
    if (button !== undefined) mouse(Number(button), Number(column) - 1, Number(row) - 1, press === 'M')
    else if (focus !== undefined) { isAway = focus === 'O'; soon() }
    else if (high !== undefined) { if (Number(high) > 0 && Number(wide) > 0) { cell = { height: Number(high), width: Number(wide) }; isDirty = true; soon() } }
    else if (key === 'q' || key === '\x1b' || key === '\x03' || key === '\x04') leave()
    else if (isChoosing) chosenBy(key)
    else if (key === '\t' || key === 'd') enter(beside(1))
    else if (key === '\x1b[Z') enter(beside(-1))
    else if (key === 'm') chooseAnew()
    else if (key === 't') { light = HOURS[(HOURS.indexOf(light) + 1) % HOURS.length] ?? null; soon() }
    else if (key === 'y') walk()
  }
}

// ---- start --------------------------------------------------------------------------------------

stdin.setRawMode(true)
stdin.resume()
const answer = await ask()
if (answer === null) {
  leave(1, process.env.TMUX ? 'dojo cannot draw inside tmux: run it in a terminal window of its own'
    : 'This terminal does not show pictures: dojo needs Windows Terminal 1.22 or newer, kitty, Ghostty, '
      + 'or another that knows sixels or the kitty graphics protocol')
}
way = answer
stdout.write('\x1b[?1049h\x1b[?25l\x1b[?1003h\x1b[?1006h\x1b[?1004h')
isEntered = true
choices = chosen()
clans = await open(Date.now()).catch(() => [])
fedAt = chosenAt = Date.now()
// where somebody is at war there is more than one dojo: which one is asked first
isChoosing = has(choices, 'war') && atWar(clans)
stdin.on('data', heard)
stdout.on('drain', () => { isBlocked = false })
// the cells may have another size after a change of font: they are asked for again
stdout.on('resize', () => { isDirty = true; stdout.write('\x1b[16t'); soon() })
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, () => leave())
safely()
