// The prompt tab of the dojo, alive: the talk as it comes in, what is typed there sent on as the person's
// own, and the way in for `claude --dojo`.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, On } from 'claude-code'

import type { Room } from '../types'
import { talk, wrap } from './dojo/chat'
import type { Line, Said } from './dojo/chat'
import { enterHall, PANE } from './hall'
import { C } from './paint'
import { roomNow } from './seat'

const CHAT = { plugin: 'flow', key: 'chat' } as const
const chatted = atom(CHAT, 0)
const ARRIVAL = { plugin: 'flow', key: 'arrival' } as const
const arrival = atom(ARRIVAL, 'none' as 'none' | 'waiting' | 'done')
const ROOM = { plugin: 'flow', key: 'room' } as const
const room = atom(ROOM, 'companions' as Room)

/** The dojo as it is opened on a full page. */
export const PAGE = { id: PANE, title: '道場 Dojo', placement: 'full', focus: true, closeOnEscape: true, rows: 3 } as const
const MOST_ROWS = 40 // of the transcript that are looked at
const SOON_MS = 350 // between two drawings while words stream in

let streaming = ''
let waiting: string[] = []
let note = ''
let isSoon = false
let kept: { version: number; messages: Said[] } | undefined

/** Draws the tab again, where it is the one that is open. */
export async function refresh($: EngineInterface): Promise<void> {
  if ((await roomNow($)) === 'prompt') await update($, chatted, n => n + 1)
}
function soon($: EngineInterface): void {
  if (isSoon) return
  isSoon = true
  $.clock.after(SOON_MS, () => { isSoon = false; refresh($).catch(() => {}) })
}

/** The window's lines: the talk, then what stops it from going on, where something does. */
export async function chatNow($: EngineInterface, width: number, rows: number, needs: string | null): Promise<Line[]> {
  const version = await read($, chatted)
  if (kept?.version !== version) {
    const messages = await $.session.messages({ last: MOST_ROWS }).catch(() => [])
    kept = { version, messages: 'deny' in messages ? [] : messages }
  }
  const lines = talk(kept.messages, streaming, waiting, width, rows)
  if (note !== '') lines.push(...wrap(`✕ ${note}`, width).map(text => ({ text, color: '#f38ba8' })))
  // a question is put in the conversation, behind this page: they have to go there to answer it
  if (needs !== null) lines.push(...wrap(`? Claude waits for you (${needs}). Press Esc to answer.`, width).map(text => ({ text, color: C.gold, isBold: true as const })))
  return lines.slice(-rows)
}

/** What was typed in the tab: a command is run, anything else is asked of Claude. */
export async function send($: EngineInterface, value: string): Promise<void> {
  const text = value.trim()
  if (text === '') return
  note = ''
  const command = /^\/([\w:-]+)\s*([\s\S]*)$/.exec(text)
  if (command) {
    const [, name = '', args = ''] = command
    $.command.run({ command: name, args }).catch(async () => { note = `/${name} could not be run from here`; await refresh($) })
  } else {
    const isBusy = (await $.state.get({ plugin: 'flow', key: 'claude' })).value === 'working'
    // their press of Enter in this field is what makes it their turn
    $.prompt.submit({ text: value, asUser: true, consent: 'Pressed Enter in the dojo prompt tab' }).catch(async () => { note = 'That could not be sent'; waiting = waiting.filter(w => w !== text); await refresh($) })
    if (isBusy) waiting = [...waiting, text]
  }
  await refresh($)
}

/** `claude --dojo` marks the session it starts. */
export async function arrive($: EngineInterface): Promise<void> {
  if ((await $.env.get('FLOW_DOJO')) !== '1') return
  await $.env.set('FLOW_DOJO', undefined) // it is not for what Claude starts
  await update($, arrival, () => 'waiting')
}
/** The dojo is open: nothing is left to do for whoever came in that way. */
export async function arrived($: EngineInterface): Promise<void> {
  if ((await read($, arrival)) === 'waiting') await update($, arrival, () => 'done')
}
/** `claude --dojo "…"`: their own prompt is the first thing they do, and the dojo opens with it. */
export async function welcome($: EngineInterface): Promise<void> {
  if ((await read($, arrival)) !== 'waiting') return
  await update($, arrival, () => 'done')
  await update($, room, () => 'prompt')
  await enterHall($)
  await $.ui.open(PAGE)
}

export function chat(on: On): void {
  on('session.append', async ($, e, next) => {
    const done = await next(e)
    if (e.agentId === undefined) {
      if (e.door === 'response') streaming = ''
      if (e.door === 'prompt' || e.door === 'delivery' || e.door === 'queue') {
        const text = e.message.content.map(block => ('text' in block && typeof block.text === 'string' ? block.text : '')).join('')
        waiting = waiting.filter(w => !text.includes(w))
      }
      soon($)
    }
    return done
  }).catch(($, e, next) => next(e))

  // the answer shows as it comes, where somebody has the tab open
  on('turn.step', async function* ($, e, next) {
    if (e.agentId !== undefined || (await roomNow($)) !== 'prompt') return yield* next(e)
    streaming = ''
    const stream = next(e)
    let step = await stream.next()
    while (!step.done) {
      const chunk = step.value
      if (chunk.kind === 'text') { streaming += chunk.text; soon($) }
      yield chunk
      step = await stream.next()
    }
    return step.value
  })
}
