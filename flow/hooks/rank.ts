// A rank earned by prompts sent, from foot soldier to shogun.
const RANKS = [
  { from: 0, kanji: '足軽', name: 'Ashigaru' },
  { from: 500, kanji: '侍', name: 'Samurai' },
  { from: 1500, kanji: '旗本', name: 'Hatamoto' },
  { from: 3500, kanji: '大名', name: 'Daimyo' },
  { from: 7500, kanji: '将軍', name: 'Shogun' },
] as const

export type Rank = (typeof RANKS)[number]
export type Standing = { level: number; rank: Rank; next?: Rank; left: number; progress: number }

export function standing(total: number): Standing {
  const level = Math.max(0, RANKS.findLastIndex(r => total >= r.from))
  const rank = RANKS[level] ?? RANKS[0]
  const next = RANKS[level + 1]
  if (next === undefined) return { level, rank, left: 0, progress: 1 }
  return { level, rank, next, left: next.from - total, progress: (total - rank.from) / (next.from - rank.from) }
}
