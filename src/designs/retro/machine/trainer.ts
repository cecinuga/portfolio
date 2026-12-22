import { DATASETS, makeDataset, type DatasetName, type Point } from './datasets'
import { COLUMNS, POINTS, ROWS, type Network } from './network'

/** Screen colours. They belong to the phosphor, so they ignore the theme. */
const TUBE = '#0b1f1d'
const MINT = 'rgb(132 232 190)'
const AMBER = 'rgb(242 181 49)'
const TEXT = '#d9f5e6'

const MAX_EPOCHS = 1400
const GOAL = 0.02
const LEARNING_RATE = 0.012
/** Rate of the single step behind the first picture. */
const FIRST_RATE = 0.02

/**
 * Runs one training session and paints it: the class probability of every
 * cell of the plane, the training points, and the live epoch and loss.
 */
export class Trainer {
  done = false
  private run = 0
  private dataset: DatasetName = DATASETS[0]
  private points: Point[] = []
  private field: HTMLCanvasElement

  constructor(
    private canvas: HTMLCanvasElement,
    private network: Network,
  ) {
    canvas.width = 640
    canvas.height = 480
    this.field = document.createElement('canvas')
    this.field.width = COLUMNS
    this.field.height = ROWS
    this.restart(0)
  }

  /** New random weights on the next dataset. This is what the red key does. */
  restart(run = this.run + 1): void {
    this.run = run
    this.dataset = DATASETS[run % DATASETS.length]
    this.points = makeDataset(this.dataset, POINTS, 11 + run)
    this.network.restart(this.points, 7 + run * 13)
    this.network.train(1, FIRST_RATE, GOAL)
    this.done = false
    this.paint()
  }

  /** Advances training by some epochs and repaints. */
  advance(epochs: number): void {
    if (this.done) return
    const { network } = this
    network.train(Math.min(epochs, MAX_EPOCHS - network.epoch), LEARNING_RATE, GOAL)
    this.done = network.loss < GOAL || network.epoch >= MAX_EPOCHS
    this.paint()
  }

  /** Trains to the end in one go, for people who prefer reduced motion. */
  finish(): void {
    this.advance(MAX_EPOCHS)
  }

  private paint(): void {
    const { canvas, field, network } = this
    const context = canvas.getContext('2d')
    const fieldContext = field.getContext('2d')
    if (!context || !fieldContext) return
    const { width, height } = canvas

    fieldContext.putImageData(network.paint(), 0, 0)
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
      context.fillStyle = point.label ? AMBER : MINT
      context.fillRect(x - 5, y - 5, 10, 10)
    }

    context.fillStyle = TUBE
    context.fillRect(0, height - 66, width, 66)
    context.fillStyle = TEXT
    context.font = '700 30px "Courier Prime", ui-monospace, monospace'
    context.textBaseline = 'middle'
    context.textAlign = 'left'
    context.fillText(`epoch ${String(network.epoch).padStart(4, '0')}`, 54, height - 36)
    context.textAlign = 'center'
    context.fillText(this.dataset, width / 2 + 14, height - 36)
    context.textAlign = 'right'
    context.fillText(`loss ${network.loss.toFixed(3)}`, width - 54, height - 36)
  }
}
