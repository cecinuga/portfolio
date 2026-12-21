import { DATASETS, makeDataset, Mlp, type DatasetName, type Point } from './mlp'

/** Screen colours. They belong to the phosphor, so they ignore the theme. */
const TUBE = '#0b1f1d'
const MINT = [132, 232, 190]
const AMBER = [242, 181, 49]
const TEXT = '#d9f5e6'

const COLUMNS = 64
const ROWS = 48
const POINTS = 140
const MAX_EPOCHS = 1400
const GOAL = 0.02
const LEARNING_RATE = 0.012

/**
 * Runs one training session and paints it: the class probability of every
 * cell of the plane, the training points, and the live epoch and loss.
 */
export class Trainer {
  readonly canvas: HTMLCanvasElement
  done = false
  private run = 0
  private dataset: DatasetName = DATASETS[0]
  private points: Point[] = []
  private net = new Mlp(1)
  private field: HTMLCanvasElement
  private pixels: ImageData

  constructor(canvas: HTMLCanvasElement = document.createElement('canvas')) {
    this.canvas = canvas
    canvas.width = 640
    canvas.height = 480
    this.field = document.createElement('canvas')
    this.field.width = COLUMNS
    this.field.height = ROWS
    this.pixels = new ImageData(COLUMNS, ROWS)
    this.restart(0)
  }

  /** New random weights on the next dataset. This is what the red key does. */
  restart(run = this.run + 1): void {
    this.run = run
    this.dataset = DATASETS[run % DATASETS.length]
    this.points = makeDataset(this.dataset, POINTS, 11 + run)
    this.net = new Mlp(7 + run * 13)
    this.done = false
    this.net.step(this.points)
    this.paint()
  }

  /** Advances training by some epochs and repaints. */
  advance(epochs: number): void {
    if (this.done) return
    for (let i = 0; i < epochs && !this.done; i++) {
      this.net.step(this.points, LEARNING_RATE)
      this.done = this.net.loss < GOAL || this.net.epoch >= MAX_EPOCHS
    }
    this.paint()
  }

  /** Trains to the end in one go, for people who prefer reduced motion. */
  finish(): void {
    this.advance(MAX_EPOCHS)
  }

  private paint(): void {
    const { canvas, field, pixels, net } = this
    const context = canvas.getContext('2d')
    const fieldContext = field.getContext('2d')
    if (!context || !fieldContext) return
    const { width, height } = canvas

    for (let row = 0; row < ROWS; row++) {
      for (let column = 0; column < COLUMNS; column++) {
        const p = net.predict(
          (((column + 0.5) / COLUMNS) * 2 - 1) * 1.33,
          ((row + 0.5) / ROWS) * 2 - 1,
        )
        const hue = p > 0.5 ? AMBER : MINT
        const strength = 0.1 + 0.5 * Math.abs(p - 0.5) * 2
        const offset = (row * COLUMNS + column) * 4
        pixels.data[offset] = 11 + (hue[0] - 11) * strength
        pixels.data[offset + 1] = 31 + (hue[1] - 31) * strength
        pixels.data[offset + 2] = 29 + (hue[2] - 29) * strength
        pixels.data[offset + 3] = 255
      }
    }
    fieldContext.putImageData(pixels, 0, 0)
    context.imageSmoothingEnabled = false
    context.drawImage(field, 0, 0, width, height)

    // Dark grid between the cells: chunky pixels that belong to the tube.
    context.fillStyle = 'rgba(11, 31, 29, 0.55)'
    for (let x = 0; x < width; x += width / COLUMNS) context.fillRect(x, 0, 2, height)
    for (let y = 0; y < height; y += height / ROWS) context.fillRect(0, y, width, 2)

    for (const point of this.points) {
      const x = ((point.x / 1.33 + 1) / 2) * width
      const y = ((point.y + 1) / 2) * height
      context.fillStyle = TUBE
      context.fillRect(x - 8, y - 8, 16, 16)
      context.fillStyle = `rgb(${(point.label ? AMBER : MINT).join(' ')})`
      context.fillRect(x - 5, y - 5, 10, 10)
    }

    context.fillStyle = TUBE
    context.fillRect(0, height - 66, width, 66)
    context.fillStyle = TEXT
    context.font = '700 30px "Courier Prime", ui-monospace, monospace'
    context.textBaseline = 'middle'
    context.textAlign = 'left'
    context.fillText(`epoch ${String(net.epoch).padStart(4, '0')}`, 54, height - 36)
    context.textAlign = 'center'
    context.fillText(this.dataset, width / 2 + 14, height - 36)
    context.textAlign = 'right'
    context.fillText(`loss ${net.loss.toFixed(3)}`, width - 54, height - 36)
  }
}
