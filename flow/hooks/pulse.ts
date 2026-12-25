// The clock of the dashboard. It ticks while Claude works and a little after something happened, never
// while the window is out of sight of the person, and stands still for the rest: a clock costs power.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Timer } from 'claude-code'

import type { Pulse } from '../types'
import { picks } from './choices'
import { FRAME_MS } from './live'
import { has } from './taste'

const PULSE = { plugin: 'flow', key: 'pulse' } as const
const pulse = atom(PULSE, { frame: 0, time: 0, isMoving: false } as Pulse)
const COVERED = { plugin: 'flow', key: 'isCovered' } as const
const covered = atom(COVERED, false)

let timer: Timer | undefined
let until = 0
let isAtWork = false
let isAwake = true
let isCovered = false

/** The moment to draw; what draws with it is drawn again at every tick. */
export async function pulseNow($: EngineInterface): Promise<Pulse> {
  return read($, pulse)
}

async function tick($: EngineInterface): Promise<void> {
  const time = await $.clock.now()
  const picked = await picks($)
  const isMoving = isAwake && !isCovered && (isAtWork || time < until) && picked?.isLively !== false && has(picked, 'dashboard')
  if (!isMoving) { timer?.cancel(); timer = undefined }
  await update($, pulse, now => ({ frame: now.frame + 1, time, isMoving }))
}

/** Lets it move for a while, or for as long as Claude works. */
export async function stir($: EngineInterface, ms: number, change: { isAtWork?: boolean; isAwake?: boolean } = {}): Promise<void> {
  isAtWork = change.isAtWork ?? isAtWork
  isAwake = change.isAwake ?? isAwake
  until = Math.max(until, (await $.clock.now()) + ms)
  timer ??= $.clock.every(FRAME_MS, () => { tick($).catch(() => {}) })
}

/** Whether the dojo covers the window: then nothing behind it moves. */
export async function coveredNow($: EngineInterface): Promise<boolean> {
  return read($, covered)
}
export async function cover($: EngineInterface, is: boolean): Promise<void> {
  isCovered = is
  if ((await read($, covered)) !== is) await update($, covered, () => is)
  if (!is) await stir($, 0)
}
