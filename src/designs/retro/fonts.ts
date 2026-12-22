import { latinFont } from '../fonts'
import archivoExt from './fonts/archivo-ext.woff2'
import archivo from './fonts/archivo.woff2'
import courierExt from './fonts/courier-prime-400-ext.woff2'
import courier from './fonts/courier-prime-400.woff2'
import courierBoldExt from './fonts/courier-prime-700-ext.woff2'
import courierBold from './fonts/courier-prime-700.woff2'
import michromaExt from './fonts/michroma-ext.woff2'
import michroma from './fonts/michroma.woff2'

/** Only README code uses the regular typed face, so it waits until one is on screen. */
const typedRegular = latinFont('Courier Prime', '400', courier, courierExt).map((font) => ({
  ...font,
  eager: false,
}))

export const fonts = [
  ...latinFont('Archivo', '400 700', archivo, archivoExt),
  ...typedRegular,
  ...latinFont('Courier Prime', '700', courierBold, courierBoldExt),
  ...latinFont('Michroma', '400', michroma, michromaExt),
]
