import { latinFont } from '../fonts'
import sairaExt from './fonts/saira-ext.woff2'
import saira from './fonts/saira.woff2'
import sometypeExt from './fonts/sometype-mono-ext.woff2'
import sometype from './fonts/sometype-mono.woff2'
import tekturExt from './fonts/tektur-ext.woff2'
import tektur from './fonts/tektur.woff2'

export const fonts = [
  ...latinFont('Saira', '400 700', saira, sairaExt),
  ...latinFont('Sometype Mono', '400 700', sometype, sometypeExt),
  ...latinFont('Tektur', '400 900', tektur, tekturExt),
]
