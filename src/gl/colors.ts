export type Rgb = [number, number, number]

/** Reads CSS custom properties of the page, for scenes that share its palette. */
export function readPalette() {
  const css = getComputedStyle(document.documentElement)
  const text = (name: string) => css.getPropertyValue(name).trim()
  const parser = document.createElement('canvas').getContext('2d')!
  return {
    text,
    /** A colour as numbers from 0 to 1, whatever notation the CSS writes it in. */
    color(name: string): Rgb {
      parser.fillStyle = '#888888'
      parser.fillStyle = text(name)
      const hex = parseInt(String(parser.fillStyle).slice(1), 16)
      return [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]
    },
  }
}

export type Palette = ReturnType<typeof readPalette>
