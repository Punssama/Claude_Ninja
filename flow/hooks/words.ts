import type { Busy } from './mascot/work'

// While a turn runs: "<word>…"
const WORKING = [
  'Sharpening the blade', 'Folding the steel', 'Practicing the kata', 'Reading the wind',
  'Studying the terrain', 'Lighting the forge', 'Grinding the ink', 'Walking the old road',
  'Drawing the bow', 'Sweeping the dojo', 'Crossing the bridge', 'Waiting for the right moment',
  'Following the way', 'Tying the armor', 'Tracing the brush stroke', 'Passing through the gate',
]

// The same in a narrow window, where the small ninja needs the end of the line
const BRIEF = ['Forging', 'Sharpening', 'Sparring', 'Meditating', 'Training', 'Sneaking', 'Tracking', 'Scouting']

// While a tool runs, by what the small ninja does: in full, and in a narrow window
const DOING: Partial<Record<Busy | 'roll', readonly [readonly string[], readonly string[]]>> = {
  read: [['Reading the scrolls', 'Studying the old texts', 'Unrolling the scroll'], ['Reading', 'Studying']],
  search: [['Scouting ahead', 'Searching the forest', 'Following the tracks'], ['Scouting', 'Searching']],
  cut: [['Cutting the bamboo', 'Making the cut', 'Shaping the wood'], ['Cutting', 'Shaping']],
  seal: [['Weaving hand seals', 'Calling the lightning', 'Casting a jutsu'], ['Casting', 'Summoning']],
  crane: [['Sending a paper crane', 'Waiting for the crane', 'Asking the wind'], ['Asking', 'Listening']],
  stamp: [['Pressing the seal'], ['Sealing']],
  fan: [['Leading the clones', 'Commanding the shadows'], ['Leading', 'Commanding']],
  roll: [['Rolling up the scroll'], ['Rolling up']],
}

// When it ends: "<word> for 12s"
const FINISHED = ['Trained', 'Forged', 'Sparred', 'Practiced', 'Meditated', 'Marched', 'Held the line', 'Walked the way']

// Under the gate, one a day: real Japanese proverbs.
export const PROVERBS = [
  ['七転び八起き', 'Fall seven times, stand up eight.'],
  ['好きこそ物の上手なれ', 'What you love is what you master.'],
  ['千里の道も一歩から', 'A thousand-mile road starts with one step.'],
  ['継続は力なり', 'Keeping at it is strength.'],
  ['勝って兜の緒を締めよ', 'After the win, tighten your helmet cords.'],
  ['猿も木から落ちる', 'Even monkeys fall from trees.'],
  ['塵も積もれば山となる', 'Even dust, piled up, becomes a mountain.'],
  ['急がば回れ', 'In a hurry? Take the longer, safer road.'],
  ['初心忘るべからず', 'Never forget your beginner\'s mind.'],
  ['雨垂れ石を穿つ', 'Raindrops wear through stone.'],
  ['案ずるより産むが易し', 'Doing it is easier than worrying about it.'],
  ['備えあれば憂いなし', 'Be prepared, and there is nothing to fear.'],
  ['石の上にも三年', 'Sit three years on a cold stone, and it warms.'],
  ['温故知新', 'Study the old to discover the new.'],
] as const

const EXAMPLES = [
  'What shall we forge today?',
  'Name your quest. Say what victory looks like',
  'What is one small thing you want working today?',
  'Paste an error and we will hunt it down',
  'Got half an idea? Ask me to interview you about it',
]

/** The same text always gives the same pick, so a word holds still for its whole turn. */
export function pick(list: readonly string[], seed: string): string {
  let hash = 7
  for (const ch of seed) hash = (hash * 31 + (ch.codePointAt(0) ?? 0)) >>> 0
  return list[hash % list.length] ?? ''
}

export const working = (seed: string, isBrief = false, busy: Busy | 'roll' = 'think') => pick(DOING[busy]?.[isBrief ? 1 : 0] ?? (isBrief ? BRIEF : WORKING), seed)
export const finished = (seed: string) => pick(FINISHED, seed)
export const proverb = (day: number) => PROVERBS[((day % PROVERBS.length) + PROVERBS.length) % PROVERBS.length] ?? PROVERBS[0]

export function example(seed: string, file: string | null): string {
  return pick(file === null ? EXAMPLES : [...EXAMPLES, `Walk me through ${file} like I am new here`], seed)
}

// What the ninja says, now and then, over its head. Its bubble is one line of `BUBBLE` columns; a kanji
// takes two.
export const BUBBLE = 36
const HOURS = [
  [5, 11, 'おはよう · Good morning.'],
  [11, 17, 'こんにちは · Ready when you are.'],
  [17, 22, 'こんばんは · Good evening.'],
] as const
export const greeting = (hour: number): string => HOURS.find(([from, to]) => hour >= from && hour < to)?.[2] ?? '夜分に · A quiet night for work.'
export const SAYINGS = {
  march: ['お待たせ · Thank you for waiting.', '一件落着 · That one took a while.'],
  passed: ['的中 · All green.', 'お見事 · Every test passed.'],
  falls: ['七転び八起き · Down three, up four.', 'もう一度 · Once more, from the top.'],
  night: ['もう遅い · Past midnight. Rest soon.'],
  tea: ['一服 · Ninety minutes in. Tea?'],
  stopped: ['承知 · Stopped, as you wish.'],
  petted: ['ふふ · They like you.'],
} as const
export const saying = (what: keyof typeof SAYINGS, seed: string): string => pick(SAYINGS[what], seed)
export const fullScroll = (percent: number): string => `巻物 · ${percent}% full. Time to /compact?`
/** A limit comes near; `left` is in milliseconds, until it starts over. */
export function runningLow(limit: string, percent: number, left: number | null): string {
  const minutes = Math.ceil((left ?? 0) / 60000), hours = Math.floor(minutes / 60)
  const back = minutes <= 0 ? '' : `, back in ${hours >= 24 ? `${Math.floor(hours / 24)}d${hours % 24}h` : hours > 0 ? `${hours}h${String(minutes % 60).padStart(2, '0')}m` : `${minutes}m`}`
  return `兵糧 · ${limit} limit ${Math.round(percent)}%${back}`
}
