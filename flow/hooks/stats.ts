// Counts prompts per day from the times in Claude Code's own prompt history. Only the times are
// read out of the file, and nothing leaves this computer.
export type Stats = {
  /** Days in a row with at least one prompt, up to today, or up to yesterday before today's first. */
  streak: number
  today: number
  /** Every prompt in the history. */
  total: number
  /** Prompts on each of the last days, oldest first, today last. */
  days: number[]
}

export function promptTimes(history: string): number[] {
  return [...history.matchAll(/"timestamp":\s*(\d{13})\b/g)].map(m => Number(m[1]))
}

/** The calendar day a time falls on for the person, as a plain day number. */
export function dayOf(time: number, offsetMinutes: number): number {
  return Math.floor((time - offsetMinutes * 60000) / 86400000)
}

/** `offsetMinutes` is what `Date.prototype.getTimezoneOffset` answers: minutes behind UTC. */
export function count(times: readonly number[], now: number, offsetMinutes: number, span = 14): Stats {
  const perDay = new Map<number, number>()
  for (const time of times) {
    const day = dayOf(time, offsetMinutes)
    perDay.set(day, (perDay.get(day) ?? 0) + 1)
  }
  const today = dayOf(now, offsetMinutes)
  let streak = 0
  for (let day = perDay.has(today) ? today : today - 1; perDay.has(day); day--) streak++
  return {
    streak,
    today: perDay.get(today) ?? 0,
    total: times.length,
    days: Array.from({ length: span }, (_, i) => perDay.get(today - span + 1 + i) ?? 0),
  }
}
