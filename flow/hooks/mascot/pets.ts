// The companions: small friends that live on the prompt's border beside the ninja. Each is 9 characters
// by 3 and looks to the right. `E` over `e` is an eye two dots high: open it is dark, and a lid closes it.
import type { PetName } from '../../types'
import type { Ink } from './canvas'
import type { Art, Legend } from './sprite'

export const PET = { columns: 9, rows: 3 } as const
export const WIDE = PET.columns * 2
export const HIGH = PET.rows * 3

export type { PetName }

export type Pet = {
  name: string
  /** What it is, for the dojo. */
  kind: string
  kanji: string
  /** One color that stands for it in a list. */
  swatch: string
  legend: Legend
  /** The ink of its closed eyes. */
  lid: Ink
  /** Standing sideways, without legs and tail. */
  body: Art
  legs: Art
  steps: readonly [Art, Art]
  tails: readonly [Art, Art]
  /** At rest, looking at the person; twice, so a tail or an ear can move. */
  sit: readonly [Art, Art]
  sleep: Art
  /** What it does when it feels like it, a picture for every two ticks. May be wider than the rest: it reaches ahead. */
  trick: readonly Art[]
  /** It hops or flies where others walk. */
  gait: 'walk' | 'hop' | 'fly'
}

const inks: Record<string, Ink> = {
  k: 'eye', w: 'white', r: 'red', R: 'redDark', g: 'gold', c: 'cream', p: 'heart', o: 'orange', O: 'orangeDark',
  y: 'fireYellow', Y: 'fireOrange', x: 'fireRed', a: 'aura', b: 'air', s: 'edge', B: 'bark',
}
const none: Art = []

export const PETS = {
  deshi: {
    name: 'Deshi', kind: 'apprentice', kanji: '弟子', swatch: '#d97757', legend: inks, lid: 'orangeDark', gait: 'walk',
    body: [
      '......kkkkkkkkkkkk',
      '......rrrrggggrrrr',
      '......rrrrggggrrrr',
      '......ooEooooooEoo',
      '......ooeooooooeoo',
      '......kkkkkkkkkkkk',
      '......oooooooooooO',
    ],
    legs: ['', '', '', '', '', '', '', '......oo.oo..oo.oO', '......oo.oo..oo.oO'],
    steps: [
      ['', '', '', '', '', '', '', '......oooooooooooO', '.....oo...ooo...oO'],
      ['', '', '', '', '', '', '', '......oooooooooooO', '.......ooo...ooo..'],
    ],
    tails: [
      ['..................', 'rr..rr............', '..rrrrrr..........', '..................', 'rrrr..............', '....rr............'],
      ['..................', '..rr..rr..........', 'rr..rr............', '..................', '..rrrr............', 'rr................'],
    ],
    sit: [
      ['...kkkkkkkkkkkk...', '...rrrrggggrrrr...', '...rrrrggggrrrr...', '...ooEooooooEoo...', '...ooeooooooeoo...', '...kkkkkkkkkkkk...', '...oooooooooooO...', '...oooooooooooO...', '..ooo.oo..oo.ooo..'],
      ['...kkkkkkkkkkkk...', '.r.rrrrggggrrrr...', 'r.rrrrrggggrrrr...', '...ooEooooooEoo...', '...ooeooooooeoo...', '...kkkkkkkkkkkk...', '...oooooooooooO...', '...oooooooooooO...', '..ooo.oo..oo.ooo..'],
    ],
    sleep: ['', '', '', '....kkkkkkkkkkkk..', '....rrrrggggrrrr..', 'rrrrrrrrggggrrrr..', '....ooEooooooEoo..', '....ooeooooooeoo..', '...oooooooooooooo.'],
    trick: [
      ['', '', '..............................', '....................ss........', '..................ss..........', '................BBss..........', '................BB............'],
      ['', '................ss............', '................ss............', '................ss............', '................ss............', '................BB............', '................BB............'],
      ['........................bb....', '..........................bb..', '............................bb', '............................bb', '............................bb', '................BBssssssss..bb', '..........................bb..'],
      ['', '', '', '', '', '................BBssssssss....', ''],
    ],
  },
  fox: {
    name: 'Kon', kind: 'white fox', kanji: '狐', swatch: '#f4f1ff', legend: { ...inks, f: 'fox', F: 'foxDark', t: 'foxTip' }, lid: 'foxDark', gait: 'walk',
    body: [
      '..........ff....ff',
      '..........ffffffff',
      '..........ffffffff',
      '..........fEffffEf',
      '....fffffffeffffef',
      '...ffffffffffkkfff',
      '...fffffffrrrrrr..',
    ],
    legs: ['', '', '', '', '', '', '', '...ff.ff..ff..ff..', '...FF.FF..ff..ff..'],
    steps: [
      ['', '', '', '', '', '', '', '..ff....ffff..ff..', '..FF....FFff...ff.'],
      ['', '', '', '', '', '', '', '....ffff..ffff....', '....FFff...fff....'],
    ],
    tails: [
      ['.tt...............', 'tttt..............', 'tttt..............', 'ffff..............', 'fffff.............', '.ffff.............'],
      ['...tt.............', '..tttt............', '..tttt............', '.ffff.............', '.fffff............', '..ffff............'],
    ],
    sit: [
      ['..........ff....ff', '..........ffffffff', '.....tt...ffffffff', '....tttt..fEffffEf', '....tttt..feffffef', '....ffff..fffkkfff', '....ffffffrrrrrrrr', '.....fffffffffffff', '......ffffffffffff'],
      ['..........ff....ff', '..........ffffffff', '..........ffffffff', '......tt..fEffffEf', '....tttt..feffffef', '....tttt..fffkkfff', '....ffffffrrrrrrrr', '....ffffffffffffff', '......ffffffffffff'],
    ],
    sleep: ['', '', '', '..........ff....ff', '....ffffffffffffff', '..ffffffffffffffff', '.fffffffffEffffEff', 'ttttFFFFFFeffffeff', 'ttttFFFFFFFFkkff..'],
    // fox fire
    trick: [
      ['', '', '......aa..........', '......bb..........'],
      ['......aa..........', '......bb..........', '......aa..........', '..................', ''],
      ['....aa....aa......', '....bb....bb......', '....aa....aa......', '..................'],
      ['..aa....aa....aa..', '..bb....bb....bb..', '..aa....aa....aa..'],
    ],
  },
  shiba: {
    name: 'Hachi', kind: 'shiba', kanji: '犬', swatch: '#e9a55c', legend: { ...inks, d: 'dog', D: 'dogDark' }, lid: 'dogDark', gait: 'walk',
    body: [
      '..........dd....dd',
      '..........dddddddd',
      '..........dddddddd',
      '..........dEccccEd',
      '...ddddddddeckkced',
      '..ddddddddddccccdd',
      '..ddddddddrrrrrr..',
    ],
    legs: ['', '', '', '', '', '', '', '..dd..dd..dd..dd..', '..cc..cc..cc..cc..'],
    steps: [
      ['', '', '', '', '', '', '', '.dd....dddd....dd.', '.cc....cccc....cc.'],
      ['', '', '', '', '', '', '', '...dddd....dddd...', '...cccc....cccc...'],
    ],
    tails: [
      ['..................', '.ddd..............', 'dd.dd.............', 'dd.dd.............', '..ddd.............'],
      ['..................', '..ddd.............', '.dd.dd............', '.dd.d.............', '..ddd.............'],
    ],
    sit: [
      ['..........dd....dd', '..........dddddddd', '..........dddddddd', '..........dEccccEd', '.....ddd..deckkced', '....dd.dd.ddccccdd', '....dd.dd.rrrrrrrr', '......dddddcccccdd', '.......ddddccccddd'],
      ['..........dd....dd', '..........dddddddd', '..........dddddddd', '..........dEccccEd', '......ddd.deckkced', '.....dd.ddddccccdd', '.....dd.d.rrrrrrrr', '......dddddcccccdd', '.......ddddccccddd'],
    ],
    sleep: ['', '', '', '..........dd....dd', '..dddddddddddddddd', '.ddddddddddddddddd', 'ddddddddddEddddEdd', 'ddddddddddeccccedd', '.ccc.ddddddckkcd..'],
    trick: [none, none, none, none], // it chases its tail, see `figure`
  },
  cat: {
    name: 'Tama', kind: 'lucky cat', kanji: '猫', swatch: '#8f96bd', legend: { ...inks, a: 'cat', A: 'catDark', y: 'catEye' }, lid: 'catDark', gait: 'walk',
    body: [
      '..........a......a',
      '..........aa....aa',
      '..........aaaaaaaa',
      '..........aEaaaaEa',
      '....aaaaaaaeaaaaea',
      '...aaaaaaaaaccccaa',
      '...aaaaaaarrggrr..',
    ],
    legs: ['', '', '', '', '', '', '', '...aa.aa..aa..aa..', '...AA.AA..aa..aa..'],
    steps: [
      ['', '', '', '', '', '', '', '..aa....aaaa..aa..', '..AA....AAaa...aa.'],
      ['', '', '', '', '', '', '', '....aaaa..aaaa....', '....AAaa...aaa....'],
    ],
    tails: [
      ['AA................', 'aa................', 'aa................', '.aa...............', '.aaa..............', '..aa..............'],
      ['...AA.............', '...aa.............', '..aa..............', '..aa..............', '.aaa..............', '..aa..............'],
    ],
    sit: [
      ['..........a......a', '..........aa....aa', '..........aaaaaaaa', '..........aEaaaaEa', '.....A....aeaaaaea', '....aa....aaccccaa', '....aa....rrggrrrr', '.....aaaaaaaaaaaaa', '......aaaaaaaaaaaa'],
      ['..........a......a', '..........aa....aa', '..........aaaaaaaa', '..........aEaaaaEa', '......A...aeaaaaea', '......aa..aaccccaa', '......aa..rrggrrrr', '.....aaaaaaaaaaaaa', '......aaaaaaaaaaaa'],
    ],
    sleep: ['', '', '', '..........a......a', '....aaaaaaaa....aa', '..aaaaaaaaaaaaaaaa', '.aaaaaaaaaEaaaaEaa', 'AAAaaaaaaaeaaaaeaa', '.AAAAAAaaaaaccaa..'],
    // the lucky cat's wave
    trick: [
      ['..........a......a', '..........aa....aa', '..........aaaaaaaa', '..........aEaaaaEa', '.....A....aeaaaaea', '....aa.cc.aaccccaa', '....aa.aaarrggrrrr', '.....aaaaaaaaaaaaa', '......aaaaaaaaaaaa'],
      ['..........a......a', '..........aa....aa', '......cc..aaaaaaaa', '......aa..aEaaaaEa', '.....Aaa..aeaaaaea', '....aaaa..aaccccaa', '....aaaaaarrggrrrr', '.....aaaaaaaaaaaaa', '......aaaaaaaaaaaa'],
    ],
  },
  toad: {
    name: 'Gama', kind: 'toad', kanji: '蛙', swatch: '#7fcf6e', legend: { ...inks, t: 'toad', T: 'toadDark', l: 'toadLit' }, lid: 'toadDark', gait: 'hop',
    body: [
      '...tttt....tttt...',
      '...tEEt....tEEt...',
      '..tteetttttteett..',
      '.tttttttttttttttt.',
      '.ttTTTTTTTTTTTTtt.',
      '.ttlllllllllllltt.',
      'ttttlllllllllltttt',
    ],
    legs: ['', '', '', '', '', '', '', 'ttttlllllllllltttt', 'TTTT.TT....TT.TTTT'],
    steps: [
      ['', '', '', '', '', '', '', '.tttlllllllllltttt', '..TT.TT....TT.TT..'],
      ['', '', '', '', '', '', '', 'tt.tllllllllllt.tt', 'TT..............TT'],
    ],
    tails: [none, none],
    sit: [
      ['...tttt....tttt...', '...tEEt....tEEt...', '..tteetttttteett..', '.tttttttttttttttt.', '.ttTTTTTTTTTTTTtt.', '.ttlllllllllllltt.', 'ttttlllllllllltttt', 'ttttlllllllllltttt', 'TTTT.TT....TT.TTTT'],
      ['...tttt....tttt...', '...tEEt....tEEt...', '..tteetttttteett..', '.tttttttttttttttt.', '.ttTTTTTTTTTTTTtt.', '.tllllllllllllllt.', 'tttllllllllllllttt', 'ttttlllllllllltttt', 'TTTT.TT....TT.TTTT'],
    ],
    sleep: ['', '', '', '...tttt....tttt...', '..ttTTttttttTTtt..', '.tttttttttttttttt.', '.ttTTTTTTTTTTTTtt.', 'ttttlllllllllltttt', 'TTTTTTTTTTTTTTTTTT'],
    // a long tongue
    trick: [
      ['', '', '', '', '..............rr..........', '', ''],
      ['', '', '', '..........................', '..............rrrrrrrrrrkk', '', ''],
      ['', '', '', '', '..............rrrrrr......', '', ''],
    ],
  },
  owl: {
    name: 'Fuku', kind: 'owl', kanji: '梟', swatch: '#a9805e', legend: { ...inks, o: 'owl', O: 'owlDark', L: 'owlLit' }, lid: 'owlDark', gait: 'fly',
    body: [
      '....oo......oo....',
      '....oooooooooo....',
      '...oooooooooooo...',
      '...oLLLLooLLLLo...',
      '...oLEELooLEELo...',
      '...oLeeLggLeeLo...',
      '...oooLLLLLLooo...',
      '....ooLLLLLLoo....',
      '......gg..gg......',
    ],
    legs: none,
    steps: [
      ['OO..............OO', 'OOO............OOO', '.OOO..........OOO.', '..OO..........OO..'],
      ['', '', '', '..................', '..OO..........OO..', '.OOO..........OOO.', 'OOO............OOO', 'OO..............OO'],
    ],
    tails: [none, none],
    sit: [
      ['....oo......oo....', '....oooooooooo....', '...oooooooooooo...', '...oLLLLooLLLLo...', '...oLEELooLEELo...', '...oLeeLggLeeLo...', '..OOooLLLLLLooOO..', '..OOooLLLLLLooOO..', '......gg..gg......'],
      ['....oo......oo....', '....oooooooooo....', '...oooooooooooo...', '...oLLLLooLLLLo...', '...oLEELooLEELo...', '...oLeeLggLeeLo...', '.OOoooLLLLLLoooOO.', '.OO.ooLLLLLLoo.OO.', '......gg..gg......'],
    ],
    sleep: ['....oo......oo....', '....oooooooooo....', '...oooooooooooo...', '...oooooooooooo...', '...oLEELooLEELo...', '...oLeeLggLeeLo...', '..OOooLLLLLLooOO..', '..OOooLLLLLLooOO..', '......gg..gg......'],
    trick: [
      ['....oo......oo....', '....oooooooooo....', '...oooooooooooo...', '...LLLLooLLLLoo...', '...LEELooLEELoo...', '...LeeLggLeeLoo...'],
      ['....oo......oo....', '....oooooooooo....', '...oooooooooooo...', '...ooLLLLooLLLL...', '...ooLEELooLEEL...', '...ooLeeLggLeeL...'],
    ],
  },
  dragon: {
    name: 'Ryu', kind: 'dragon', kanji: '竜', swatch: '#4fd1c5', legend: { ...inks, t: 'dragon', T: 'dragonDark', l: 'dragonLit' }, lid: 'dragonDark', gait: 'walk',
    body: [
      '..........gg....gg',
      '..........gttttttg',
      '..........tttttttt',
      '..........tEttttEt',
      '...ttttttttellllet',
      '..tttttttttlllllll',
      '.tttttllllllllll..',
    ],
    legs: ['', '', '', '', '', '', '', '.ttt.tt...tt.tt...', '..tt.TT...tt.TT...'],
    steps: [
      ['', '', '', '', '', '', '', '.ttt...tt.tt..tt..', '..TT...tt.TT..tt..'],
      ['', '', '', '', '', '', '', '.ttttt....ttt.....', '...tTT....tTT.....'],
    ],
    tails: [
      ['.......TT.........', '.....TTTT.........', 'YY.TTTTTT.........', 'tt..TTTTT.........', 'tt................', '.tt...............', '.t................'],
      ['..................', '.YY...............', '.ttTTT............', 'tt.TTTTTT.........', 'tt..TTTTT.........', '.tt...............', '.t................'],
    ],
    sit: [
      ['..........gg....gg', '..........gttttttg', '.....TT...tttttttt', '......TTT.tEttttEt', '....tt.TTTtellllet', '....tt....llllllll', '.....ttttttllllllt', '......tttttllllllt', '........tttt..tttt'],
      ['..........gg....gg', '..........gttttttg', '..........tttttttt', '....TTTTT.tEttttEt', '....tt.TTTtellllet', '....tt....llllllll', '.....ttttttllllllt', '......tttttllllllt', '........tttt..tttt'],
    ],
    sleep: ['', '', '', '..........gg....gg', '....tttttttttttttt', '..tttttttttttttttt', '.tttttttttEttttEtt', 'ttTTTTTTTTettttett', 'tt..llllllllllll..'],
    // a little fire
    trick: [
      ['', '', '', '', '..................yy......', '..................yy......', ''],
      ['', '', '....................YYYY..', '..................yyyyYY..', '..................yyyyyyYY', '..................yyyyyyYY', '....................YYYY..'],
      ['', '......................YY..', '....................xxYYxx', '..................yyYYYYxx', '..................yyyyYYYY', '..................yyYYYYxx', '....................xxxx..'],
      ['', '', '........................xx', '......................xx..', '....................xx....', '........................xx', ''],
    ],
  },
} as const satisfies Record<PetName, Pet>

export const PET_NAMES = Object.keys(PETS) as PetName[]
