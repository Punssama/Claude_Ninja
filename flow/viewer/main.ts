// The training hall on its own, filling a terminal: every Claude Code window that is open trains in the one
// hall, and nothing of them is changed. Pictures go by the kitty graphics protocol, tile by tile as they change, and the
// words on the board lie over them as characters.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { plates, standing } from '../hooks/dojo/hall'
import type { Plate } from '../hooks/dojo/hall'
import { widthOf } from '../hooks/dojo/page'
import { doorOf, nextArea } from '../hooks/hall/areas'
import {
  advance, carry, cast, grabbed, greet, lift, please, putDown, resettle, scene, touched,
} from '../hooks/hall/cast'
import { atWar } from '../hooks/hall/clans'
import type { Clan } from '../hooks/hall/clans'
import { hourOf } from '../hooks/hall/garden'
import type { Hour } from '../hooks/hall/garden'
import { build, isSamePlace, put } from '../hooks/hall/show'
import type { Show } from '../hooks/hall/show'
import { tags, words } from '../hooks/hall/words'
import { SEASONS, seasonOf } from '../hooks/season'
import { has, shaped } from '../hooks/taste'
import type { Choices, Hall } from '../types'
import { clans as open, CONFIG, end } from './feed'

const STEP_MS = 125
const FEED_MS = 500, CHOICES_MS = 3000
const LEAST = { columns: 30, rows: 10 }
const ID = 0x5d0000 + ((process.pid & 0xff) << 8) // the pictures' own numbers
const TORII = '#f4795b', FAINT = '#8b86a0'
const HOURS: readonly (Hour | null)[] = [null, 'day', 'dusk', 'night', 'dawn']

const { stdin, stdout } = process
const HELP = `dojo: the training hall of the flow mod. Every open Claude Code window has its ninja in it, with a number
and a color of its own; whoever it sends out wears the same.

  q, Esc    leave       t  change the light       mouse  point to read more, click to say hello
  y         the yard, where those go who find no room indoors (or click the signpost)
  drag      a window's ninja out through the sliding door, to stop its session (its talk is kept)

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
  let out = at(tile.column + (show?.left ?? 0), tile.row + TOP + (show?.top ?? 0))
  for (let i = 0; i < tile.png.length; i += 4096) {
    const more = i + 4096 < tile.png.length ? 1 : 0
    const keys = i === 0 ? `a=T,f=100,q=2,C=1,z=-1500000000,i=${ID + index},p=1,c=${tile.columns},r=${tile.rows},m=${more}` : `m=${more},q=2`
    out += `\x1b_G${keys};${tile.png.slice(i, i + 4096)}\x1b\\`
  }
  return out
}

// ---- who is in it -------------------------------------------------------------------------------

let clans: Clan[] = []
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
let fedAt = 0, chosenAt = 0
// the window's ninja the mouse is down on, and what was last done to a session, told for a while
let held: { id: string; column: number; row: number } | null = null
let notice = { text: '', until: 0 }
let isReading = false
let timer: NodeJS.Timeout | undefined

const season = () => (choices.season === 'auto' || choices.season === 'off' ? seasonOf(new Date().getMonth()) : choices.season)
const outfit = () => (choices.outfit === 'auto' ? SEASONS[seasonOf(new Date().getMonth())].outfit : choices.outfit)

function header(columns: number): string {
  const working = clans.filter(c => c.news.claude === 'working').length
  const count = clans.length === 0 ? 'no Claude Code window yet: start `claude`, or `claude --dojo`'
    : `${clans.length} ${clans.length === 1 ? 'window' : 'windows'} · ${working} at work`
  return paint(TORII, ' 道場 Dojo ', true) + paint(FAINT, fit(`  ${count}`, columns - 11))
}

function footer(words: Hall, columns: number): string {
  const { text, color } = standing(words, Date.now(), Math.floor(Date.now() / 1000) % 2 === 0)
  const hint = has(choices, 'send') ? 'drag out to stop · y yard · q quit ' : 'y dojo/yard · t light · q quit '
  const told = Date.now() < notice.until ? notice.text : clans.length === 0 ? 'Nobody trains yet' : text
  const left = fit(` ${told}`, columns - widthOf(hint) - 1)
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
  on.isWarShown = has(choices, 'war')
  const isWar = on.isWarShown && atWar(clans)
  let out = ''
  const isReshaped = show === null || show.hour !== hour || show.season !== season() || show.isWar !== isWar || JSON.stringify(show.region) !== JSON.stringify(size)
  if (isReshaped || isDirty || show?.area !== view) {
    const isMoved = !isSamePlace(size, show)
    show = build(size, hour, season(), view, isWar, show)
    if (isMoved) resettle(on, show)
    put(show, scene(on, show), tags(on, show, clans, now, pointed))
    out += '\x1b[2J' // takes the old pictures and words with it
    out += show.tiles.map(picture).join('')
    shown = []
    head = foot = told = ''
    isDirty = false
  }
  for (let i = 0; i < steps; i++) advance(on, show, clans, outfit(), choices.pets)
  for (const tile of put(show, scene(on, show), tags(on, show, clans, now, pointed))) out += picture(tile, show.tiles.indexOf(tile))

  said = words(on, show, clans, now, pointed)
  const next = plates(said), text = JSON.stringify(next)
  if (text !== told) {
    const { left, top } = show
    for (const old of shown) out += at(old.x + left, old.y + TOP + top) + '\x1b[0m' + ' '.repeat(old.columns)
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
  if (now - chosenAt >= CHOICES_MS) { choices = chosen(); chosenAt = now }
  if (!isReading && now - fedAt >= FEED_MS) {
    isReading = true
    fedAt = now
    open(now).then(found => { clans = found }, () => {}).finally(() => { isReading = false })
  }
  // a quiet hall, or one in a window that is not looked at, gets fewer pictures at the same pace
  const isBusy = clans.some(c => c.news.claude === 'working' || c.news.helpers.size > 0)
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
  if (show === null) return
  const x = column - (show.left ?? 0), y = row - TOP - (show.top ?? 0) // of the picture
  const px = ((x + 0.5) * show.size.cell.width) / show.scale.x
  const py = ((y + 0.5) * show.size.cell.height) / show.scale.y
  if (!isDown && !isMove) { release(); return }
  if (isMove && held !== null && (button & 3) === 0) {
    if (on.carried === null) {
      if (column === held.column && row === held.row) return
      if (!has(choices, 'send')) { held = null; return }
      lift(on, held.id)
    }
    carry(on, show, px, py)
    soon()
    return
  }
  if (row === 0) return
  if (isMove) {
    const id = under(x, y)?.id ?? null
    if (id !== pointed) { pointed = id; soon() }
    return
  }
  if (!isDown || (button & 3) !== 0) return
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

const INPUT = /\x1b\[<(\d+);(\d+);(\d+)([Mm])|\x1b\[([IO])|\x1b\[6;(\d+);(\d+)t|\x1b_G[^\x1b]*\x1b\\|\x1b\[[\d;?<>]*[A-Za-z~]|\x1b.|[\s\S]/g

function heard(data: Buffer): void {
  for (const found of data.toString('utf8').matchAll(INPUT)) {
    const [key, button, column, row, press, focus, high, wide] = found
    if (button !== undefined) mouse(Number(button), Number(column) - 1, Number(row) - 1, press === 'M')
    else if (focus !== undefined) { isAway = focus === 'O'; soon() }
    else if (high !== undefined) { if (Number(high) > 0 && Number(wide) > 0) { cell = { height: Number(high), width: Number(wide) }; isDirty = true; soon() } }
    else if (key === 'q' || key === '\x1b' || key === '\x03' || key === '\x04') leave()
    else if (key === 't') { light = HOURS[(HOURS.indexOf(light) + 1) % HOURS.length] ?? null; soon() }
    else if (key === 'y') walk()
  }
}

// ---- start --------------------------------------------------------------------------------------

stdin.setRawMode(true)
stdin.resume()
if (!(await ask())) leave(1, process.env.TMUX ? 'dojo cannot draw inside tmux: run it in a kitty or Ghostty window of its own' : 'This terminal does not show pictures: dojo needs kitty, Ghostty or another with the kitty graphics protocol')
stdout.write('\x1b[?1049h\x1b[?25l\x1b[?1003h\x1b[?1006h\x1b[?1004h')
isEntered = true
clans = await open(Date.now()).catch(() => [])
fedAt = Date.now()
stdin.on('data', heard)
stdout.on('drain', () => { isBlocked = false })
// the cells may have another size after a change of font: they are asked for again
stdout.on('resize', () => { isDirty = true; stdout.write('\x1b[16t'); soon() })
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, () => leave())
safely()
