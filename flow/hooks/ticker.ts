// A client's clock that can stand still or slow down. One that runs wakes the whole interface at every
// tick, and that is paid for even where the tick finds nothing to do.
export type Ticker = { pace: (ms: number | null) => void }
export function ticker(surface: { every: (ms: number, fn: () => void) => () => void }, tick: () => void): Ticker {
  let now: number | null = null, stop: (() => void) | null = null
  return {
    pace(ms) {
      if (ms === now) return
      stop?.()
      now = ms
      stop = ms === null ? null : surface.every(ms, tick)
    },
  }
}
