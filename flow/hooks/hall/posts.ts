// How a window tells the others of its war. What it is at can be read from the files Claude Code keeps,
// but not that it is at war: so it writes that into the store that all windows share, under its session.
import type { Campaign, WarPart } from '../../types'
import type { WarNews } from './deeds'

const PREFIX = 'at-war/'
export const postOf = (session: string): string => `${PREFIX}${session}`
/** Whose post this is; null where the key is of something else. */
export const sessionOf = (key: string): string | null =>
  key.startsWith(PREFIX) ? key.slice(PREFIX.length) : null

type Part = Exclude<WarPart, 'general'>
export type Post = { stage: Campaign['stage']; parts: [string, Part][] }
export const written = ({ stage, parts }: WarNews): Post => ({ stage, parts: [...parts] })

/** A post as it was found, which another version may have written; null where it tells of no war. */
export function heeded(found: unknown): WarNews | null {
  const { stage, parts } = (found ?? {}) as { stage?: unknown; parts?: unknown }
  if (stage !== 'armed' && stage !== 'fighting') return null
  const known = (Array.isArray(parts) ? parts : []).filter(
    (one): one is [string, Part] =>
      Array.isArray(one) && typeof one[0] === 'string' && (one[1] === 'soldier' || one[1] === 'metsuke'),
  )
  return { stage, parts: new Map(known) }
}
