import { latinFont } from '../fonts'
import type { Font } from '../types'
import antiqueExt from './fonts/zen-antique-ext.woff2'
import antiqueKanji from './fonts/zen-antique-kanji.woff2'
import antique from './fonts/zen-antique.woff2'
import regularExt from './fonts/zen-kaku-gothic-new-400-ext.woff2'
import regular from './fonts/zen-kaku-gothic-new-400.woff2'
import mediumExt from './fonts/zen-kaku-gothic-new-500-ext.woff2'
import medium from './fonts/zen-kaku-gothic-new-500.woff2'
import boldExt from './fonts/zen-kaku-gothic-new-700-ext.woff2'
import bold from './fonts/zen-kaku-gothic-new-700.woff2'

/** The dozen characters on the cartouches. A new word there needs a new file. */
const kanji: Font = {
  family: 'Zen Antique',
  weight: '400',
  url: antiqueKanji,
  unicodeRange:
    'U+4ECB, U+4F5C, U+54C1, U+5B9F, U+5DF1, U+6B74, U+7B46, U+7D39, U+8077, U+81EA, U+968F, U+9A13',
  eager: true,
}

export const fonts = [
  kanji,
  ...latinFont('Zen Antique', '400', antique, antiqueExt),
  ...latinFont('Zen Kaku Gothic New', '400', regular, regularExt),
  ...latinFont('Zen Kaku Gothic New', '500', medium, mediumExt),
  ...latinFont('Zen Kaku Gothic New', '700', bold, boldExt),
]
