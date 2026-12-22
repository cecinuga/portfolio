//! What JavaScript sees: one network, the points it learns from and the picture
//! of what it thinks, all in fixed places of the module's memory. No bindings
//! generator, no allocator and no standard library, so the module weighs a few
//! kilobytes and never asks for more memory than it starts with.

#![cfg_attr(target_arch = "wasm32", no_std)]

mod lanes;
mod network;

use core::cell::UnsafeCell;
use lanes::{LANES, Lanes};
use network::{Network, POINTS, Points};

/// Size of the picture: one pixel per cell of the plane.
const COLUMNS: usize = 64;
const ROWS: usize = 48;
/// The plane goes from −1.33 to 1.33 across, so that its cells are square.
const ASPECT: f32 = 1.33;

/// Colours of the tube: dark glass that lights up in one of two phosphors.
const TUBE: [f32; 3] = [11.0, 31.0, 29.0];
const MINT: [f32; 3] = [132.0, 232.0, 190.0];
const AMBER: [f32; 3] = [242.0, 181.0, 49.0];

struct State {
    network: Network,
    points: Points,
    pixels: [[u32; COLUMNS]; ROWS],
}

struct Shared(UnsafeCell<State>);

// SAFETY: the module is built without threads, so nothing runs at the same time.
unsafe impl Sync for Shared {}

static STATE: Shared = Shared(UnsafeCell::new(State {
    network: Network::new(),
    points: Points {
        x: [[0.0; LANES]; POINTS / LANES],
        y: [[0.0; LANES]; POINTS / LANES],
        label: [[0.0; LANES]; POINTS / LANES],
    },
    pixels: [[0; COLUMNS]; ROWS],
}));

fn with<T>(run: impl FnOnce(&mut State) -> T) -> T {
    // SAFETY: one thread, and no exported function calls another, so this is the
    // only reference while `run` works.
    run(unsafe { &mut *STATE.0.get() })
}

/// Where to write the points: every x, then every y, then every label, as f32.
#[unsafe(no_mangle)]
pub extern "C" fn points() -> *const Points {
    with(|state| &raw const state.points)
}

/// Where `paint` leaves the picture: 64 × 48 pixels of RGBA.
#[unsafe(no_mangle)]
pub extern "C" fn pixels() -> *const [u32; COLUMNS] {
    with(|state| state.pixels.as_ptr())
}

/// New random weights.
#[unsafe(no_mangle)]
pub extern "C" fn restart(seed: u32) {
    with(|state| state.network.restart(seed));
}

/// Trains for some epochs, or until the loss is under `goal`. Returns the epoch it is at.
#[unsafe(no_mangle)]
pub extern "C" fn train(epochs: u32, rate: f32, goal: f32) -> u32 {
    with(|state| {
        state.network.train(&state.points, epochs, rate, goal);
        state.network.epoch()
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn loss() -> f32 {
    with(|state| state.network.loss())
}

/// Colours every cell of the plane by the class it would go to, and how surely.
#[unsafe(no_mangle)]
pub extern "C" fn paint() {
    with(|state| {
        for (row, line) in state.pixels.iter_mut().enumerate() {
            let y = Lanes::splat((row as f32 + 0.5) / ROWS as f32 * 2.0 - 1.0);
            for (group, cells) in line.chunks_exact_mut(LANES).enumerate() {
                let x = core::array::from_fn(|lane| {
                    let column = (group * LANES + lane) as f32;
                    ((column + 0.5) / COLUMNS as f32 * 2.0 - 1.0) * ASPECT
                });
                let guesses = state.network.predict(Lanes::from_array(x), y).to_array();
                for (cell, guess) in cells.iter_mut().zip(guesses) {
                    let phosphor = if guess > 0.5 { AMBER } else { MINT };
                    let strength = 0.1 + (guess - 0.5).abs();
                    let [r, g, b] = core::array::from_fn(|k| {
                        (TUBE[k] + (phosphor[k] - TUBE[k]) * strength + 0.5) as u8
                    });
                    *cell = u32::from_le_bytes([r, g, b, 255]);
                }
            }
        }
    });
}

#[cfg(target_arch = "wasm32")]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    core::arch::wasm32::unreachable()
}
