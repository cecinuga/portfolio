//! A multilayer perceptron, 2 → 10 → 10 → 1, that learns to separate two groups
//! of points with full-batch gradient descent (Adam):
//!
//! ```text
//! h1 = tanh(W1·x + b1)     h2 = tanh(W2·h1 + b2)     p = σ(W3·h2 + b3)
//! L  = −mean( y·log p + (1 − y)·log(1 − p) )
//! ```
//!
//! Four points go through it side by side, one in each lane.

use crate::lanes::{LANES, Lanes, ln};

pub const POINTS: usize = 140;
const BATCHES: usize = POINTS / LANES;
const HIDDEN: usize = 10;

/// Every weight and bias, one after the other: for each layer the rows of its
/// matrix, then its biases. Rounded up to a whole number of lanes.
const WEIGHTS_1: usize = 0;
const BIASES_1: usize = WEIGHTS_1 + HIDDEN * 2;
const WEIGHTS_2: usize = BIASES_1 + HIDDEN;
const BIASES_2: usize = WEIGHTS_2 + HIDDEN * HIDDEN;
const WEIGHTS_3: usize = BIASES_2 + HIDDEN;
const BIAS_3: usize = WEIGHTS_3 + HIDDEN;
const PARAMS: usize = (BIAS_3 + 1).next_multiple_of(LANES);

type Params = [f32; PARAMS];
type Layer = [Lanes; HIDDEN];

/// The points to learn from, stored by coordinate, so that a batch is a plain load.
#[repr(C)]
pub struct Points {
    pub x: [[f32; LANES]; BATCHES],
    pub y: [[f32; LANES]; BATCHES],
    /// 0 or 1.
    pub label: [[f32; LANES]; BATCHES],
}

pub struct Network {
    params: Params,
    /// Adam's running mean of each gradient, and of its square.
    mean: Params,
    square: Params,
    epoch: u32,
    /// 0.9ᵉᵖᵒᶜʰ and 0.999ᵉᵖᵒᶜʰ: how much of the two means is still their empty start.
    unseen: [f32; 2],
    loss: f32,
}

/// Small deterministic generator, so a seed always replays the same training run.
struct Mulberry32(u32);

impl Mulberry32 {
    /// A number in [0, 1).
    fn next(&mut self) -> f32 {
        self.0 = self.0.wrapping_add(0x6d2b_79f5);
        let a = self.0;
        let mut t = (a ^ (a >> 15)).wrapping_mul(1 | a);
        t = t.wrapping_add((t ^ (t >> 7)).wrapping_mul(61 | t)) ^ t;
        ((t ^ (t >> 14)) as f64 / 4_294_967_296.0) as f32
    }
}

/// Σ wᵢ · inputᵢ + bias
#[inline(always)]
fn neuron(weights: &[f32], input: &[Lanes], bias: f32) -> Lanes {
    let mut sum = Lanes::splat(bias);
    for (&weight, &value) in weights.iter().zip(input) {
        sum = sum + Lanes::splat(weight) * value;
    }
    sum
}

impl Network {
    /// All zeros, which cost no bytes in the module. It is of no use before `restart`.
    pub const fn new() -> Self {
        Self {
            params: [0.0; PARAMS],
            mean: [0.0; PARAMS],
            square: [0.0; PARAMS],
            epoch: 0,
            unseen: [0.0; 2],
            loss: 0.0,
        }
    }

    /// Starts over with random weights.
    pub fn restart(&mut self, seed: u32) {
        *self = Self::new();
        self.unseen = [1.0; 2];
        let mut random = Mulberry32(seed);
        // Xavier initialisation, limit = √(6 / (inputs + outputs)), keeps the
        // tanh units out of their flat ends at epoch 0. Biases start at zero.
        for (first, count, limit) in [
            (WEIGHTS_1, HIDDEN * 2, 0.707_106_77),
            (WEIGHTS_2, HIDDEN * HIDDEN, 0.547_722_6),
            (WEIGHTS_3, HIDDEN, 0.738_548_9),
        ] {
            for weight in &mut self.params[first..first + count] {
                *weight = (random.next() * 2.0 - 1.0) * limit;
            }
        }
    }

    pub fn epoch(&self) -> u32 {
        self.epoch
    }

    pub fn loss(&self) -> f32 {
        self.loss
    }

    #[inline(always)]
    fn forward(&self, x: Lanes, y: Lanes) -> (Layer, Layer, Lanes) {
        let p = &self.params;
        let mut h1 = [Lanes::splat(0.0); HIDDEN];
        let mut h2 = h1;
        for (o, h) in h1.iter_mut().enumerate() {
            let row = WEIGHTS_1 + o * 2;
            *h = neuron(&p[row..row + 2], &[x, y], p[BIASES_1 + o]).tanh();
        }
        for (o, h) in h2.iter_mut().enumerate() {
            let row = WEIGHTS_2 + o * HIDDEN;
            *h = neuron(&p[row..row + HIDDEN], &h1, p[BIASES_2 + o]).tanh();
        }
        let out = neuron(&p[WEIGHTS_3..WEIGHTS_3 + HIDDEN], &h2, p[BIAS_3]).sigmoid();
        (h1, h2, out)
    }

    /// Probability that each of four points belongs to class 1.
    #[inline(always)]
    pub fn predict(&self, x: Lanes, y: Lanes) -> Lanes {
        self.forward(x, y).2
    }

    /// The loss, and the sum over all points of its gradient for every parameter.
    fn backpropagate(&self, points: &Points) -> (f32, Params) {
        let p = &self.params;
        let one = Lanes::splat(1.0);
        let mut loss = 0.0;
        let mut grads = [Lanes::splat(0.0); PARAMS];
        for batch in 0..BATCHES {
            let x = Lanes::from_array(points.x[batch]);
            let y = Lanes::from_array(points.y[batch]);
            let label = Lanes::from_array(points.label[batch]);
            let (h1, h2, out) = self.forward(x, y);

            // The probability it gave to the right answer: p or 1 − p.
            let right = one - label - out + Lanes::splat(2.0) * label * out;
            for probability in right.clamp(1e-6, 1.0 - 1e-6).to_array() {
                loss -= ln(probability);
            }

            // For a sigmoid output with cross-entropy, dL/dz collapses to p − y.
            let delta3 = out - label;
            grads[BIAS_3] = grads[BIAS_3] + delta3;
            let mut delta1 = [Lanes::splat(0.0); HIDDEN];
            for o in 0..HIDDEN {
                let weight = &mut grads[WEIGHTS_3 + o];
                *weight = *weight + delta3 * h2[o];
                // d tanh(z)/dz = 1 − tanh(z)²
                let delta2 = delta3 * Lanes::splat(p[WEIGHTS_3 + o]) * (one - h2[o] * h2[o]);
                grads[BIASES_2 + o] = grads[BIASES_2 + o] + delta2;
                let row = WEIGHTS_2 + o * HIDDEN;
                let weights = p[row..row + HIDDEN].iter();
                for (i, (grad, &weight)) in grads[row..row + HIDDEN].iter_mut().zip(weights).enumerate() {
                    *grad = *grad + delta2 * h1[i];
                    delta1[i] = delta1[i] + delta2 * Lanes::splat(weight);
                }
            }
            for o in 0..HIDDEN {
                let delta = delta1[o] * (one - h1[o] * h1[o]);
                grads[BIASES_1 + o] = grads[BIASES_1 + o] + delta;
                let row = WEIGHTS_1 + o * 2;
                grads[row] = grads[row] + delta * x;
                grads[row + 1] = grads[row + 1] + delta * y;
            }
        }
        (loss, grads.map(Lanes::sum))
    }

    /// One epoch: forward, backpropagation over every point, one Adam update.
    pub fn step(&mut self, points: &Points, rate: f32) {
        let (loss, grads) = self.backpropagate(points);
        self.loss = loss / POINTS as f32;
        self.epoch += 1;
        self.unseen[0] *= 0.9;
        self.unseen[1] *= 0.999;
        // The means start at zero, so early on they are too small by a known factor.
        let step = Lanes::splat(rate / (1.0 - self.unseen[0]));
        let scale = Lanes::splat(1.0 / (1.0 - self.unseen[1]));
        let share = Lanes::splat(1.0 / POINTS as f32);

        let (params, _) = self.params.as_chunks_mut::<LANES>();
        let (means, _) = self.mean.as_chunks_mut::<LANES>();
        let (squares, _) = self.square.as_chunks_mut::<LANES>();
        let (grads, _) = grads.as_chunks::<LANES>();
        for (((param, mean), square), grad) in params.iter_mut().zip(means).zip(squares).zip(grads) {
            let g = Lanes::from_array(*grad) * share;
            let m = Lanes::splat(0.9) * Lanes::from_array(*mean) + Lanes::splat(0.1) * g;
            let v = Lanes::splat(0.999) * Lanes::from_array(*square) + Lanes::splat(0.001) * g * g;
            *mean = m.to_array();
            *square = v.to_array();
            let change = step * m / ((v * scale).sqrt() + Lanes::splat(1e-8));
            *param = (Lanes::from_array(*param) - change).to_array();
        }
    }

    /// Up to `epochs` steps, fewer if the loss falls under `goal` on the way.
    pub fn train(&mut self, points: &Points, epochs: u32, rate: f32, goal: f32) {
        for _ in 0..epochs {
            self.step(points, rate);
            if self.loss < goal {
                break;
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Two rings, one inside the other: no straight line separates them.
    fn rings() -> Points {
        let mut points = Points {
            x: [[0.0; LANES]; BATCHES],
            y: [[0.0; LANES]; BATCHES],
            label: [[0.0; LANES]; BATCHES],
        };
        for i in 0..POINTS {
            let (batch, lane) = (i / LANES, i % LANES);
            let label = (i % 2) as f32;
            let (sin, cos) = (i as f32 * 0.7).sin_cos();
            let radius = 0.3 + 0.48 * label;
            points.x[batch][lane] = radius * cos;
            points.y[batch][lane] = radius * sin;
            points.label[batch][lane] = label;
        }
        points
    }

    /// The gradient that backpropagation gives has to be the slope of the loss.
    #[test]
    fn gradient_is_the_slope_of_the_loss() {
        let points = rings();
        let mut net = Network::new();
        net.restart(7);
        let (_, grads) = net.backpropagate(&points);
        const NUDGE: f32 = 1e-2;
        for k in 0..=BIAS_3 {
            let original = net.params[k];
            net.params[k] = original + NUDGE;
            let above = net.backpropagate(&points).0;
            net.params[k] = original - NUDGE;
            let below = net.backpropagate(&points).0;
            net.params[k] = original;
            let slope = (above - below) / (2.0 * NUDGE);
            assert!(
                (slope - grads[k]).abs() < 0.02 + 0.01 * slope.abs(),
                "parameter {k}: slope {slope}, gradient {}",
                grads[k]
            );
        }
    }

    #[test]
    fn learns_what_no_straight_line_can_separate() {
        let points = rings();
        let mut net = Network::new();
        net.restart(7);
        net.train(&points, 1400, 0.012, 0.02);
        assert!(net.loss() < 0.02, "loss stayed at {}", net.loss());
        assert!(net.epoch() < 1400);
    }
}
