//! Four numbers at a time. With `simd128` they share one register and one
//! instruction; without it the same code runs on plain arrays, which is what
//! older browsers and the tests use.

use core::ops::{Add, Div, Mul, Sub};

pub const LANES: usize = 4;

#[cfg(target_feature = "simd128")]
mod backend {
    use super::LANES;
    use core::arch::wasm32::*;

    pub type Raw = v128;

    pub fn from_array(a: [f32; LANES]) -> Raw {
        f32x4(a[0], a[1], a[2], a[3])
    }
    pub fn to_array(a: Raw) -> [f32; LANES] {
        [
            f32x4_extract_lane::<0>(a),
            f32x4_extract_lane::<1>(a),
            f32x4_extract_lane::<2>(a),
            f32x4_extract_lane::<3>(a),
        ]
    }
    pub fn add(a: Raw, b: Raw) -> Raw {
        f32x4_add(a, b)
    }
    pub fn sub(a: Raw, b: Raw) -> Raw {
        f32x4_sub(a, b)
    }
    pub fn mul(a: Raw, b: Raw) -> Raw {
        f32x4_mul(a, b)
    }
    pub fn div(a: Raw, b: Raw) -> Raw {
        f32x4_div(a, b)
    }
    pub fn min(a: Raw, b: Raw) -> Raw {
        f32x4_pmin(a, b)
    }
    pub fn max(a: Raw, b: Raw) -> Raw {
        f32x4_pmax(a, b)
    }
    pub fn sqrt(a: Raw) -> Raw {
        f32x4_sqrt(a)
    }
    pub fn round(a: Raw) -> Raw {
        f32x4_nearest(a)
    }
    /// 2 to the power of a whole number, written straight into the exponent bits.
    pub fn power_of_two(a: Raw) -> Raw {
        i32x4_shl(i32x4_add(i32x4_trunc_sat_f32x4(a), i32x4_splat(127)), 23)
    }
}

#[cfg(not(target_feature = "simd128"))]
mod backend {
    use super::LANES;

    pub type Raw = [f32; LANES];

    fn zip(a: Raw, b: Raw, f: impl Fn(f32, f32) -> f32) -> Raw {
        [f(a[0], b[0]), f(a[1], b[1]), f(a[2], b[2]), f(a[3], b[3])]
    }
    pub fn from_array(a: [f32; LANES]) -> Raw {
        a
    }
    pub fn to_array(a: Raw) -> [f32; LANES] {
        a
    }
    pub fn add(a: Raw, b: Raw) -> Raw {
        zip(a, b, |a, b| a + b)
    }
    pub fn sub(a: Raw, b: Raw) -> Raw {
        zip(a, b, |a, b| a - b)
    }
    pub fn mul(a: Raw, b: Raw) -> Raw {
        zip(a, b, |a, b| a * b)
    }
    pub fn div(a: Raw, b: Raw) -> Raw {
        zip(a, b, |a, b| a / b)
    }
    pub fn min(a: Raw, b: Raw) -> Raw {
        zip(a, b, |a, b| if b < a { b } else { a })
    }
    pub fn max(a: Raw, b: Raw) -> Raw {
        zip(a, b, |a, b| if b > a { b } else { a })
    }
    /// Newton's method. Halving the exponent bits gives a first guess within a few percent.
    pub fn sqrt(a: Raw) -> Raw {
        a.map(|x| {
            let guess = f32::from_bits((x.to_bits() >> 1) + 0x1fbd_1df5);
            (0..3).fold(guess, |root, _| 0.5 * (root + x / root))
        })
    }
    /// At this size a float has no bits left for a fraction, so adding it rounds.
    pub fn round(a: Raw) -> Raw {
        const WHOLE: f32 = 12_582_912.0;
        a.map(|x| (x + WHOLE) - WHOLE)
    }
    pub fn power_of_two(a: Raw) -> Raw {
        a.map(|n| f32::from_bits(((n as i32 + 127) as u32) << 23))
    }
}

#[derive(Clone, Copy)]
pub struct Lanes(backend::Raw);

impl Lanes {
    #[inline(always)]
    pub fn splat(value: f32) -> Self {
        Self(backend::from_array([value; LANES]))
    }
    #[inline(always)]
    pub fn from_array(values: [f32; LANES]) -> Self {
        Self(backend::from_array(values))
    }
    #[inline(always)]
    pub fn to_array(self) -> [f32; LANES] {
        backend::to_array(self.0)
    }
    #[inline(always)]
    pub fn sum(self) -> f32 {
        let [a, b, c, d] = self.to_array();
        a + b + c + d
    }
    #[inline(always)]
    pub fn clamp(self, low: f32, high: f32) -> Self {
        Self(backend::min(
            backend::max(self.0, Self::splat(low).0),
            Self::splat(high).0,
        ))
    }
    #[inline(always)]
    pub fn sqrt(self) -> Self {
        Self(backend::sqrt(self.0))
    }

    /// eˣ, right to about seven digits.
    ///
    /// eˣ = 2ⁿ · eʳ, where n is the nearest whole number of doublings and what
    /// is left, |r| ≤ ln 2 / 2, is small enough for six terms of the Taylor series.
    #[inline(always)]
    pub fn exp(self) -> Self {
        let x = self.clamp(-87.0, 88.0);
        let n = Self(backend::round((x * Self::splat(core::f32::consts::LOG2_E)).0));
        // ln 2 in two parts, so that subtracting it many times loses no digits.
        let r = x - n * Self::splat(0.693_359_4) - n * Self::splat(-2.121_944_4e-4);
        let mut series = Self::splat(1.0 / 720.0);
        for coefficient in [1.0 / 120.0, 1.0 / 24.0, 1.0 / 6.0, 0.5, 1.0, 1.0] {
            series = series * r + Self::splat(coefficient);
        }
        series * Self(backend::power_of_two(n.0))
    }

    /// σ(x) = 1 / (1 + e⁻ˣ)
    #[inline(always)]
    pub fn sigmoid(self) -> Self {
        let one = Self::splat(1.0);
        one / (one + (Self::splat(0.0) - self).exp())
    }

    /// tanh is the same curve, twice as steep and stretched from (0, 1) to (−1, 1).
    #[inline(always)]
    pub fn tanh(self) -> Self {
        let two = Self::splat(2.0);
        two * (two * self).sigmoid() - Self::splat(1.0)
    }
}

impl Add for Lanes {
    type Output = Self;
    #[inline(always)]
    fn add(self, other: Self) -> Self {
        Self(backend::add(self.0, other.0))
    }
}

impl Sub for Lanes {
    type Output = Self;
    #[inline(always)]
    fn sub(self, other: Self) -> Self {
        Self(backend::sub(self.0, other.0))
    }
}

impl Mul for Lanes {
    type Output = Self;
    #[inline(always)]
    fn mul(self, other: Self) -> Self {
        Self(backend::mul(self.0, other.0))
    }
}

impl Div for Lanes {
    type Output = Self;
    #[inline(always)]
    fn div(self, other: Self) -> Self {
        Self(backend::div(self.0, other.0))
    }
}

/// ln x for x > 0. Splits off the exponent, then uses ln m = 2 · artanh((m − 1) / (m + 1)).
pub fn ln(x: f32) -> f32 {
    let bits = x.to_bits();
    let exponent = ((bits.wrapping_sub(0x3f35_04f3) as i32) >> 23) as f32;
    let mantissa = f32::from_bits(bits.wrapping_sub(((exponent as i32) << 23) as u32));
    let f = (mantissa - 1.0) / (mantissa + 1.0);
    let f2 = f * f;
    let series = 1.0 + f2 * (1.0 / 3.0 + f2 * (0.2 + f2 * (1.0 / 7.0 + f2 / 9.0)));
    2.0 * f * series + exponent * core::f32::consts::LN_2
}

#[cfg(test)]
mod tests {
    use super::*;

    fn worst(from: f32, to: f32, error: impl Fn(f32) -> f32) -> f32 {
        (0..=20_000)
            .map(|i| from + (to - from) * i as f32 / 20_000.0)
            .map(error)
            .fold(0.0, f32::max)
    }

    #[test]
    fn functions_match_the_standard_library() {
        let first = |lanes: Lanes| lanes.to_array()[0];
        let exp = worst(-20.0, 20.0, |x| (first(Lanes::splat(x).exp()) / x.exp() - 1.0).abs());
        assert!(exp < 5e-7, "exp is off by {exp}");
        let tanh = worst(-10.0, 10.0, |x| (first(Lanes::splat(x).tanh()) - x.tanh()).abs());
        assert!(tanh < 3e-7, "tanh is off by {tanh}");
        let sqrt = worst(1e-6, 4.0, |x| (first(Lanes::splat(x).sqrt()) / x.sqrt() - 1.0).abs());
        assert!(sqrt < 3e-7, "sqrt is off by {sqrt}");
        let log = worst(1e-6, 4.0, |x| (ln(x) - x.ln()).abs());
        assert!(log < 2e-6, "ln is off by {log}");
    }
}
