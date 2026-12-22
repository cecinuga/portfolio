#!/usr/bin/env bash
# Builds the network twice from one source: with SIMD, and without it for browsers
# from before 2023. Needs Rust with the wasm32-unknown-unknown target. The results
# are committed, so that building the site needs nothing but Node.
set -euo pipefail
cd "$(dirname "$0")/network"

out=../../src/designs/retro/machine
# The whole state and its stack fit into one 64 KB page.
flags="-C link-arg=-zstack-size=24576 -C link-arg=--initial-memory=65536 -C link-arg=--max-memory=65536"

build() {
  RUSTFLAGS="$flags $1" cargo build --release --target wasm32-unknown-unknown --target-dir "target/$2"
  cp "target/$2/wasm32-unknown-unknown/release/network.wasm" "$out/$2.wasm"
}

cargo test --quiet
build "-C target-feature=+simd128" network-simd
build "" network
ls -l "$out"/*.wasm
