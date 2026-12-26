// The jutsu with which they all leave while the person reads back up the chat, and come again. All times are
// in ticks.

/** Without a key for this long, they leave again while the chat is still scrolled up. */
export const HUSH = 80
/** Back at the foot this long before they come: scrolling up and down is not for them. */
const SETTLE = 6
const SEAL = 3, CLOUD = 5
/** How long the leaving takes. */
export const LEAVE = SEAL + CLOUD

export type Veil = { isGone: boolean; since: number; footAt: number | null; backAt: number | null }
export const veil = (isGone: boolean): Veil => ({ isGone, since: -99, footAt: null, backAt: null })

/**
 * Goes or comes when it is time to, and says whether it did. `actedAt` is when the person last typed or
 * sent: only what comes after the scrolling up calls them out again, so a prompt sent just before does not
 * hold them. With `isStill` nothing moves, so nothing is waited for.
 */
export function watch(it: Veil, tick: number, isBack: boolean, actedAt: number, isStill: boolean): boolean {
  it.backAt = isBack ? it.backAt ?? tick : null
  const isActing = it.backAt !== null && actedAt > it.backAt && tick - actedAt < HUSH
  const isGoing = isBack && !isActing
  if (isGoing) it.footAt = null
  if (isGoing === it.isGone) return false
  if (!isGoing && !isActing && !isStill) {
    it.footAt ??= tick
    if (tick - it.footAt < SETTLE) return false
  }
  it.isGone = isGoing
  it.since = isStill ? -99 : tick
  return true
}

/** What shows of them: themselves, whether in the seal that casts it, and how old the cloud over each is. */
export function look(it: Veil, tick: number): { isThere: boolean; isSealing: boolean; cloud: number | null } {
  const age = tick - it.since
  const cloud = (from: number) => (age >= from && age < from + CLOUD ? age - from : null)
  if (it.isGone) return { isThere: age < SEAL, isSealing: age < SEAL, cloud: cloud(SEAL) }
  return { isThere: age >= 2, isSealing: age >= 2 && age < 8, cloud: cloud(0) }
}
