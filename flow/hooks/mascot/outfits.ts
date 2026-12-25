// What the ninja wears. An outfit only names the inks it changes; the default changes none.
import type { OutfitName } from '../../types'
import type { Dye } from './canvas'

export type { OutfitName }

export const OUTFITS = {
  shadow: { name: 'Shadow', kanji: '影', swatch: '#e8384f', dye: {} },
  snow: {
    name: 'Snow', kanji: '雪', swatch: '#cfe0ff',
    dye: { black: '#d6e0f5', cloth: '#9fb2d6', fold: '#b7c6e3', red: '#4aa3f0', redDark: '#2b6cb0', wrap: '#3a86cc', lacquer: '#365f94', lacquerLit: '#7aa5d8' },
  },
  bamboo: {
    name: 'Bamboo', kanji: '竹', swatch: '#8fd65f',
    dye: { black: '#1d4431', cloth: '#4c9466', fold: '#12291e', red: '#a4e067', redDark: '#5f9c39', wrap: '#6fae45', lacquer: '#3d6b35', lacquerLit: '#7fb765' },
  },
  sakura: {
    name: 'Sakura', kanji: '桜', swatch: '#ffa3cf',
    dye: { black: '#542741', cloth: '#a3557f', fold: '#3a1a2d', red: '#ffa3cf', redDark: '#d9669f', wrap: '#e57fb2', lacquer: '#93406b', lacquerLit: '#d98ab3' },
  },
  wave: {
    name: 'Wave', kanji: '波', swatch: '#55d6ea',
    dye: { black: '#16305c', cloth: '#3a6fb5', fold: '#0e1f3d', red: '#55d6ea', redDark: '#2795ad', wrap: '#37aec6', lacquer: '#245a8c', lacquerLit: '#5f9bd1' },
  },
  gold: {
    name: 'Shogun', kanji: '将', swatch: '#ffc94d',
    dye: { black: '#33261a', cloth: '#8a6a2e', fold: '#1f1710', red: '#ffc94d', redDark: '#c48a1c', wrap: '#d9a02f', lacquer: '#7a1f2b', lacquerLit: '#c04a55', plate: '#ffffff', plateMid: '#ffe9ad', plateDark: '#d8a840' },
  },
  festive: {
    name: 'Festive', kanji: '祭', swatch: '#ff5a62',
    dye: { black: '#c8202f', cloth: '#ff7b7b', fold: '#8e1320', red: '#ffffff', redDark: '#c6d0e6', wrap: '#2f9e57', lacquer: '#23804a', lacquerLit: '#63c586' },
  },
} as const satisfies Record<OutfitName, { name: string; kanji: string; swatch: string; dye: Dye }>

export const OUTFIT_NAMES = Object.keys(OUTFITS) as OutfitName[]
/** The same object every time, so what was drawn in it can be kept. */
export const dyeOf = (outfit: OutfitName): Dye => OUTFITS[outfit].dye
