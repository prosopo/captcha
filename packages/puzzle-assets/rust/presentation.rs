// Copyright 2021-2026 Prosopo (UK) Ltd.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

//! Renderer 2's per-board look, matching `presentation.ts`: how the recesses
//! are shaded, the effects laid over the board and (out of step) the piece,
//! and the regrain that leaves the piece's grain nowhere on the board.

use std::f64::consts::PI;

use crate::background::{clamp_to_byte, GRAIN_AMPLITUDE};
use crate::jsmath;
use crate::prng::{create_prng, Prng, SEED_BYTES};
use crate::types::RgbaImage;

/// How the hole and every decoy are shaded. One per puzzle, shared by all.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct RecessStyle {
    /// Direction the light comes from, in radians.
    pub light_angle: f64,
    /// 0 shades the rim evenly; 1 puts all of the shadow on one side.
    pub light_bias: f64,
    /// Share of the colour drained towards grey inside the recess, 0..1.
    pub desaturate: f64,
}

pub const EVEN_RECESS_STYLE: RecessStyle = RecessStyle {
    light_angle: 0.0,
    light_bias: 0.0,
    desaturate: 0.0,
};

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Point {
    pub x: f64,
    pub y: f64,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Blotch {
    pub x: f64,
    pub y: f64,
    pub sigma: f64,
    pub gain: f64,
}

pub type Stroke = Vec<Point>;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct CellSite {
    pub x: f64,
    pub y: f64,
    /// Hue rotation inside the cell, degrees.
    pub hue: f64,
    pub gain: f64,
}

/// Random values on a grid `spacing` px apart, wrapping at the edges.
#[derive(Clone, Debug, PartialEq)]
pub struct NoiseLattice {
    pub spacing: f64,
    pub columns: usize,
    pub rows: usize,
    pub values: Vec<f64>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum EffectKind {
    Stripes,
    Waves,
    Sawtooth,
    Tangent,
    Polynomial,
    Rings,
    Dots,
    Blotches,
    Swirl,
    Scribbles,
    Cells,
    Marble,
}

impl EffectKind {
    /// The TS `kind` tag.
    pub fn name(self) -> &'static str {
        match self {
            EffectKind::Stripes => "stripes",
            EffectKind::Waves => "waves",
            EffectKind::Sawtooth => "sawtooth",
            EffectKind::Tangent => "tangent",
            EffectKind::Polynomial => "polynomial",
            EffectKind::Rings => "rings",
            EffectKind::Dots => "dots",
            EffectKind::Blotches => "blotches",
            EffectKind::Swirl => "swirl",
            EffectKind::Scribbles => "scribbles",
            EffectKind::Cells => "cells",
            EffectKind::Marble => "marble",
        }
    }
}

/// A treatment laid over the board and, out of step, the piece.
#[derive(Clone, Debug, PartialEq)]
pub enum BoardEffect {
    Stripes {
        angle: f64,
        period: f64,
        amplitude: f64,
    },
    Waves {
        angle: f64,
        period: f64,
        amplitude: f64,
        /// Distance along the stripes over which they snake once.
        wavelength: f64,
        /// How far the stripes swing either side, in px.
        sway: f64,
    },
    Sawtooth {
        angle: f64,
        period: f64,
        amplitude: f64,
    },
    Polynomial {
        angle: f64,
        period: f64,
        amplitude: f64,
        /// Lowest order first, over a stripe's phase in [0, 1).
        coefficients: Vec<f64>,
        /// Maps the polynomial's range over [0, 1] onto [-1, 1].
        mid: f64,
        half_range: f64,
    },
    Tangent {
        angle: f64,
        period: f64,
        amplitude: f64,
        /// Where tan is cut off; higher keeps more of each band flat.
        limit: f64,
    },
    Dots {
        spacing: f64,
        radius: f64,
        amplitude: f64,
    },
    Blotches {
        blotches: Vec<Blotch>,
    },
    Rings {
        x: f64,
        y: f64,
        period: f64,
        amplitude: f64,
    },
    Swirl {
        x: f64,
        y: f64,
        /// Peak hue shift going round the centre.
        degrees_per_turn: f64,
        degrees_per_pixel: f64,
    },
    Scribbles {
        strokes: Vec<Stroke>,
        width: f64,
        darkness: f64,
    },
    Cells {
        sites: Vec<CellSite>,
        /// Width of the blend across a cell border, px.
        softness: f64,
    },
    Marble {
        /// Coarsest first; each finer octave counts half as much.
        octaves: Vec<NoiseLattice>,
        angle: f64,
        frequency: f64,
        turbulence: f64,
        amplitude: f64,
        /// Peak hue rotation along the veins, degrees.
        hue: f64,
    },
}

impl BoardEffect {
    pub fn kind(&self) -> EffectKind {
        match self {
            BoardEffect::Stripes { .. } => EffectKind::Stripes,
            BoardEffect::Waves { .. } => EffectKind::Waves,
            BoardEffect::Sawtooth { .. } => EffectKind::Sawtooth,
            BoardEffect::Polynomial { .. } => EffectKind::Polynomial,
            BoardEffect::Tangent { .. } => EffectKind::Tangent,
            BoardEffect::Dots { .. } => EffectKind::Dots,
            BoardEffect::Blotches { .. } => EffectKind::Blotches,
            BoardEffect::Rings { .. } => EffectKind::Rings,
            BoardEffect::Swirl { .. } => EffectKind::Swirl,
            BoardEffect::Scribbles { .. } => EffectKind::Scribbles,
            BoardEffect::Cells { .. } => EffectKind::Cells,
            BoardEffect::Marble { .. } => EffectKind::Marble,
        }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Presentation {
    pub recess: RecessStyle,
    pub effects: Vec<BoardEffect>,
    /// Where the piece's copy of the effects starts, so it does not line up.
    pub piece_offset: Point,
}

/// Effects grouped by how they look. A board draws families with equal odds,
/// then a member, so the five stripe profiles together are no likelier than
/// marble.
const EFFECT_FAMILIES: [&[EffectKind]; 8] = [
    &[
        EffectKind::Stripes,
        EffectKind::Waves,
        EffectKind::Sawtooth,
        EffectKind::Tangent,
        EffectKind::Polynomial,
    ],
    &[EffectKind::Rings],
    &[EffectKind::Dots],
    &[EffectKind::Blotches],
    &[EffectKind::Swirl],
    &[EffectKind::Scribbles],
    &[EffectKind::Cells],
    &[EffectKind::Marble],
];

fn sample_stroke(prng: &mut Prng, width: f64, height: f64) -> Stroke {
    let x0 = prng.range(-0.1, 1.1) * width;
    let y0 = prng.range(-0.1, 1.1) * height;
    let heading = prng.range(0.0, 2.0 * PI);
    let bend = prng.range(-0.04, 0.04);
    let wobble = prng.range(0.05, 0.2);
    let length = prng.range(0.5, 1.2) * width;
    let mut points = Vec::new();
    let (mut x, mut y, mut angle) = (x0, y0, heading);
    let mut travelled = 0.0;
    while travelled <= length {
        points.push(Point { x, y });
        angle += bend + wobble * jsmath::sin(travelled / 17.0);
        x += 4.0 * jsmath::cos(angle);
        y += 4.0 * jsmath::sin(angle);
        travelled += 4.0;
    }
    points
}

fn evaluate_polynomial(coefficients: &[f64], t: f64) -> f64 {
    coefficients
        .iter()
        .rev()
        .fold(0.0, |value, c| value * t + c)
}

const POLYNOMIAL_RANGE_SAMPLES: u32 = 64;

fn sample_polynomial_profile(prng: &mut Prng) -> (Vec<f64>, f64, f64) {
    let degree = prng.int(2, 5);
    let coefficients: Vec<f64> = (0..=degree).map(|_| prng.range(-1.0, 1.0)).collect();
    let mut min = f64::INFINITY;
    let mut max = f64::NEG_INFINITY;
    for i in 0..=POLYNOMIAL_RANGE_SAMPLES {
        let v = evaluate_polynomial(
            &coefficients,
            f64::from(i) / f64::from(POLYNOMIAL_RANGE_SAMPLES),
        );
        min = jsmath::min(min, v);
        max = jsmath::max(max, v);
    }
    (
        coefficients,
        (max + min) / 2.0,
        jsmath::max((max - min) / 2.0, 1e-6),
    )
}

fn sample_lattice(prng: &mut Prng, spacing: f64, width: f64, height: f64) -> NoiseLattice {
    let columns = (width / spacing).ceil() as usize + 1;
    let rows = (height / spacing).ceil() as usize + 1;
    let values = (0..columns * rows).map(|_| prng.range(-1.0, 1.0)).collect();
    NoiseLattice {
        spacing,
        columns,
        rows,
        values,
    }
}

fn smoothstep(t: f64) -> f64 {
    t * t * (3.0 - 2.0 * t)
}

fn lattice_at(lattice: &NoiseLattice, x: f64, y: f64) -> f64 {
    let gx = x / lattice.spacing;
    let gy = y / lattice.spacing;
    let x0 = gx.floor();
    let y0 = gy.floor();
    let tx = smoothstep(gx - x0);
    let ty = smoothstep(gy - y0);
    let (x0, y0) = (x0 as i64, y0 as i64);
    let at = |cx: i64, cy: i64| -> f64 {
        let row = cy.rem_euclid(lattice.rows as i64) as usize;
        let column = cx.rem_euclid(lattice.columns as i64) as usize;
        lattice
            .values
            .get(row * lattice.columns + column)
            .copied()
            .unwrap_or(0.0)
    };
    let top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx;
    let bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
    top + (bottom - top) * ty
}

/// Fractal noise in roughly [-1, 1].
fn fractal_noise(octaves: &[NoiseLattice], x: f64, y: f64) -> f64 {
    let mut sum = 0.0;
    let mut weight = 1.0;
    let mut total = 0.0;
    for lattice in octaves {
        sum += lattice_at(lattice, x, y) * weight;
        total += weight;
        weight /= 2.0;
    }
    if total > 0.0 {
        sum / total
    } else {
        0.0
    }
}

fn sample_effect(prng: &mut Prng, kind: EffectKind, width: f64, height: f64) -> BoardEffect {
    match kind {
        EffectKind::Stripes => BoardEffect::Stripes {
            angle: prng.range(0.0, PI),
            period: prng.range(9.0, 18.0),
            amplitude: prng.range(0.04, 0.12),
        },
        EffectKind::Waves => BoardEffect::Waves {
            angle: prng.range(0.0, PI),
            period: prng.range(9.0, 18.0),
            amplitude: prng.range(0.05, 0.12),
            wavelength: prng.range(40.0, 110.0),
            sway: prng.range(4.0, 14.0),
        },
        EffectKind::Sawtooth => BoardEffect::Sawtooth {
            angle: prng.range(0.0, PI),
            period: prng.range(10.0, 22.0),
            amplitude: prng.range(0.04, 0.11),
        },
        EffectKind::Polynomial => {
            let angle = prng.range(0.0, PI);
            let period = prng.range(14.0, 30.0);
            let amplitude = prng.range(0.05, 0.12);
            let (coefficients, mid, half_range) = sample_polynomial_profile(prng);
            BoardEffect::Polynomial {
                angle,
                period,
                amplitude,
                coefficients,
                mid,
                half_range,
            }
        }
        EffectKind::Tangent => BoardEffect::Tangent {
            angle: prng.range(0.0, PI),
            period: prng.range(14.0, 28.0),
            amplitude: prng.range(0.05, 0.12),
            limit: prng.range(2.0, 6.0),
        },
        EffectKind::Dots => BoardEffect::Dots {
            spacing: prng.range(10.0, 16.0),
            radius: prng.range(1.5, 3.5),
            amplitude: prng.range(0.06, 0.16),
        },
        EffectKind::Blotches => {
            let count = prng.int(6, 14);
            let blotches = (0..count)
                .map(|_| Blotch {
                    x: prng.range(0.0, width),
                    y: prng.range(0.0, height),
                    sigma: prng.range(8.0, 25.0),
                    gain: prng.range(0.86, 1.12),
                })
                .collect();
            BoardEffect::Blotches { blotches }
        }
        EffectKind::Rings => BoardEffect::Rings {
            x: prng.range(0.0, width),
            y: prng.range(0.0, height),
            period: prng.range(7.0, 16.0),
            amplitude: prng.range(0.08, 0.18),
        },
        EffectKind::Swirl => BoardEffect::Swirl {
            x: prng.range(0.0, width),
            y: prng.range(0.0, height),
            degrees_per_turn: prng.range(-90.0, 90.0),
            degrees_per_pixel: prng.range(-0.8, 0.8),
        },
        EffectKind::Cells => {
            let count = prng.int(6, 16);
            let sites = (0..count)
                .map(|_| CellSite {
                    x: prng.range(0.0, width),
                    y: prng.range(0.0, height),
                    hue: prng.range(-50.0, 50.0),
                    gain: prng.range(0.88, 1.12),
                })
                .collect();
            BoardEffect::Cells {
                sites,
                softness: prng.range(2.0, 10.0),
            }
        }
        EffectKind::Marble => {
            let base = prng.range(30.0, 70.0);
            let octave_count = prng.int(2, 4);
            let octaves = (0..octave_count)
                .map(|o| sample_lattice(prng, base / (1u64 << o) as f64, width, height))
                .collect();
            BoardEffect::Marble {
                octaves,
                angle: prng.range(0.0, PI),
                frequency: prng.range(0.03, 0.09),
                turbulence: prng.range(3.0, 8.0),
                amplitude: prng.range(0.05, 0.12),
                hue: prng.range(-25.0, 25.0),
            }
        }
        EffectKind::Scribbles => {
            let count = prng.int(3, 7);
            let strokes = (0..count)
                .map(|_| sample_stroke(prng, width, height))
                .collect();
            BoardEffect::Scribbles {
                strokes,
                width: prng.range(1.2, 2.6),
                darkness: prng.range(0.12, 0.28),
            }
        }
    }
}

pub fn sample_presentation(prng: &mut Prng, width: u32, height: u32) -> Presentation {
    let (width, height) = (f64::from(width), f64::from(height));
    let light_angle = prng.range(0.0, 2.0 * PI);
    let light_bias = prng.range(0.0, 0.8);
    let desaturate = if prng.next() < 0.5 {
        0.0
    } else {
        prng.range(0.2, 0.6)
    };
    let recess = RecessStyle {
        light_angle,
        light_bias,
        desaturate,
    };
    let mut effects = Vec::new();
    let count = prng.int(1, 3);
    let mut families: Vec<&[EffectKind]> = EFFECT_FAMILIES.to_vec();
    let mut i = 0;
    while i < count && !families.is_empty() {
        let family = families.remove(prng.int(0, families.len() as i64 - 1) as usize);
        let kind = family[prng.int(0, family.len() as i64 - 1) as usize];
        effects.push(sample_effect(prng, kind, width, height));
        i += 1;
    }
    let piece_offset = Point {
        x: prng.range(0.0, width),
        y: prng.range(0.0, height),
    };
    Presentation {
        recess,
        effects,
        piece_offset,
    }
}

/// Inner-shadow strength at a recess pixel, `(lx, ly)` from the top-left of a
/// `size` box, `d` its signed distance from the outline.
pub fn recess_shadow(
    d: f64,
    lx: f64,
    ly: f64,
    size: f64,
    strength: f64,
    style: &RecessStyle,
) -> f64 {
    if d <= -3.0 {
        return 0.0;
    }
    let half = size / 2.0;
    let facing = jsmath::cos(jsmath::atan2(ly - half, lx - half) - style.light_angle);
    strength * (1.0 + d / 3.0) * (1.0 + style.light_bias * facing)
}

/// Move a colour `amount` of the way to its own luma.
pub fn towards_grey(r: f64, g: f64, b: f64, amount: f64) -> [f64; 3] {
    let luma = 0.299 * r + 0.587 * g + 0.114 * b;
    [
        r + (luma - r) * amount,
        g + (luma - g) * amount,
        b + (luma - b) * amount,
    ]
}

fn along(x: f64, y: f64, angle: f64) -> f64 {
    x * jsmath::cos(angle) + y * jsmath::sin(angle)
}

fn phase_of(along: f64, period: f64) -> f64 {
    along / period - (along / period).floor()
}

/// Brightness multiplier an effect applies at `(x, y)`; 1 where it does nothing.
fn effect_gain(effect: &BoardEffect, x: f64, y: f64) -> f64 {
    match effect {
        BoardEffect::Stripes {
            angle,
            period,
            amplitude,
        } => 1.0 + amplitude * jsmath::sin((2.0 * PI * along(x, y, *angle)) / period),
        BoardEffect::Waves {
            angle,
            period,
            amplitude,
            wavelength,
            sway,
        } => {
            let along = along(x, y, *angle);
            let across = -x * jsmath::sin(*angle) + y * jsmath::cos(*angle);
            let swayed = along + sway * jsmath::sin((2.0 * PI * across) / wavelength);
            1.0 + amplitude * jsmath::sin((2.0 * PI * swayed) / period)
        }
        BoardEffect::Sawtooth {
            angle,
            period,
            amplitude,
        } => {
            let phase = phase_of(along(x, y, *angle), *period);
            1.0 + amplitude * (2.0 * phase - 1.0)
        }
        BoardEffect::Polynomial {
            angle,
            period,
            amplitude,
            coefficients,
            mid,
            half_range,
        } => {
            let phase = phase_of(along(x, y, *angle), *period);
            let shaped = (evaluate_polynomial(coefficients, phase) - mid) / half_range;
            1.0 + amplitude * jsmath::max(-1.0, jsmath::min(1.0, shaped))
        }
        BoardEffect::Tangent {
            angle,
            period,
            amplitude,
            limit,
        } => {
            let phase = phase_of(along(x, y, *angle), *period);
            let t = jsmath::tan(PI * (phase - 0.5));
            let capped = jsmath::max(-limit, jsmath::min(*limit, t));
            1.0 + (amplitude * capped) / limit
        }
        BoardEffect::Dots {
            spacing,
            radius,
            amplitude,
        } => {
            let dx = x - jsmath::round(x / spacing) * spacing;
            let dy = y - jsmath::round(y / spacing) * spacing;
            let fall = jsmath::max(0.0, 1.0 - jsmath::hypot(dx, dy) / radius);
            1.0 - amplitude * fall
        }
        BoardEffect::Blotches { blotches } => {
            let mut gain = 1.0;
            for b in blotches {
                let r2 = jsmath::pow(x - b.x, 2.0) + jsmath::pow(y - b.y, 2.0);
                gain *= 1.0 + (b.gain - 1.0) * jsmath::exp(-r2 / (2.0 * b.sigma * b.sigma));
            }
            gain
        }
        BoardEffect::Rings {
            x: cx,
            y: cy,
            period,
            amplitude,
        } => {
            let r = jsmath::hypot(x - cx, y - cy);
            1.0 + amplitude * jsmath::sin((2.0 * PI * r) / period)
        }
        _ => 1.0,
    }
}

/// Distance from each pixel to the nearest stroke centreline, capped at `cap`,
/// held in single precision as the TS's `Float32Array` holds it.
fn stroke_distances(
    strokes: &[Stroke],
    width: u32,
    height: u32,
    offset_x: f64,
    offset_y: f64,
    cap: f64,
) -> Vec<f32> {
    let mut distance = vec![cap as f32; width as usize * height as usize];
    let (last_x, last_y) = (f64::from(width) - 1.0, f64::from(height) - 1.0);
    for stroke in strokes {
        for pair in stroke.windows(2) {
            let (a, b) = (pair[0], pair[1]);
            let ax = a.x - offset_x;
            let ay = a.y - offset_y;
            let bx = b.x - offset_x;
            let by = b.y - offset_y;
            let x0 = jsmath::max(0.0, (jsmath::min(ax, bx) - cap).floor());
            let x1 = jsmath::min(last_x, (jsmath::max(ax, bx) + cap).ceil());
            let y0 = jsmath::max(0.0, (jsmath::min(ay, by) - cap).floor());
            let y1 = jsmath::min(last_y, (jsmath::max(ay, by) + cap).ceil());
            let vx = bx - ax;
            let vy = by - ay;
            let len2 = match vx * vx + vy * vy {
                l if l == 0.0 || l.is_nan() => 1.0,
                l => l,
            };
            let mut y = y0;
            while y <= y1 {
                let mut x = x0;
                while x <= x1 {
                    let t = jsmath::max(
                        0.0,
                        jsmath::min(1.0, ((x - ax) * vx + (y - ay) * vy) / len2),
                    );
                    let d = jsmath::hypot(x - (ax + t * vx), y - (ay + t * vy));
                    let i = y as usize * width as usize + x as usize;
                    if d < f64::from(distance[i]) {
                        distance[i] = d as f32;
                    }
                    x += 1.0;
                }
                y += 1.0;
            }
        }
    }
    distance
}

/// Rotate a colour's hue by `degrees` about the grey axis.
fn rotate_hue(r: f64, g: f64, b: f64, degrees: f64) -> [f64; 3] {
    let a = (degrees * PI) / 180.0;
    let cos = jsmath::cos(a);
    let sin = jsmath::sin(a);
    let k = (1.0 - cos) / 3.0;
    let s = (1.0_f64 / 3.0).sqrt() * sin;
    [
        r * (cos + k) + g * (k - s) + b * (k + s),
        r * (k + s) + g * (cos + k) + b * (k - s),
        r * (k - s) + g * (k + s) + b * (cos + k),
    ]
}

fn cell_tint(sites: &[CellSite], softness: f64, px: f64, py: f64) -> Option<(f64, f64)> {
    let mut nearest: Option<&CellSite> = None;
    let mut second: Option<&CellSite> = None;
    let mut d1 = f64::INFINITY;
    let mut d2 = f64::INFINITY;
    for site in sites {
        let d = jsmath::hypot(px - site.x, py - site.y);
        if d < d1 {
            second = nearest;
            d2 = d1;
            nearest = Some(site);
            d1 = d;
        } else if d < d2 {
            second = Some(site);
            d2 = d;
        }
    }
    let nearest = nearest?;
    let mix = if second.is_some() && d2 - d1 < softness {
        0.5 * (1.0 - (d2 - d1) / softness)
    } else {
        0.0
    };
    let hue = nearest.hue + (second.map_or(0.0, |s| s.hue) - nearest.hue) * mix;
    let gain = nearest.gain + (second.map_or(1.0, |s| s.gain) - nearest.gain) * mix;
    Some((hue, gain))
}

/// Lay `effects` over `image`, read as if the image's top-left sat at
/// `(offset_x, offset_y)`. Transparent pixels are left alone.
pub fn apply_effects(image: &mut RgbaImage, effects: &[BoardEffect], offset_x: f64, offset_y: f64) {
    let (width, height) = (image.width as usize, image.height as usize);
    for effect in effects {
        let stroke_distance = match effect {
            BoardEffect::Scribbles {
                strokes, width: w, ..
            } => Some(stroke_distances(
                strokes,
                image.width,
                image.height,
                offset_x,
                offset_y,
                w + 1.0,
            )),
            _ => None,
        };
        for y in 0..height {
            for x in 0..width {
                let i = (y * width + x) * 4;
                if image.data[i + 3] == 0 {
                    continue;
                }
                let mut r = f64::from(image.data[i]);
                let mut g = f64::from(image.data[i + 1]);
                let mut b = f64::from(image.data[i + 2]);
                let px = x as f64 + offset_x;
                let py = y as f64 + offset_y;
                match effect {
                    BoardEffect::Swirl {
                        x: cx,
                        y: cy,
                        degrees_per_turn,
                        degrees_per_pixel,
                    } => {
                        let angle = jsmath::atan2(py - cy, px - cx);
                        let reach = jsmath::hypot(px - cx, py - cy);
                        [r, g, b] = rotate_hue(
                            r,
                            g,
                            b,
                            jsmath::sin(angle) * degrees_per_turn + reach * degrees_per_pixel,
                        );
                    }
                    BoardEffect::Cells { sites, softness } => {
                        if let Some((hue, gain)) = cell_tint(sites, *softness, px, py) {
                            [r, g, b] = rotate_hue(r, g, b, hue);
                            r *= gain;
                            g *= gain;
                            b *= gain;
                        }
                    }
                    BoardEffect::Marble {
                        octaves,
                        angle,
                        frequency,
                        turbulence,
                        amplitude,
                        hue,
                    } => {
                        let along = along(px, py, *angle);
                        let vein = jsmath::sin(
                            along * frequency + turbulence * fractal_noise(octaves, px, py),
                        );
                        [r, g, b] = rotate_hue(r, g, b, hue * vein);
                        let gain = 1.0 + amplitude * vein;
                        r *= gain;
                        g *= gain;
                        b *= gain;
                    }
                    BoardEffect::Scribbles {
                        width: stroke_width,
                        darkness,
                        ..
                    } => {
                        let d = stroke_distance
                            .as_ref()
                            .map_or(stroke_width + 1.0, |distance| {
                                f64::from(distance[y * width + x])
                            });
                        let coverage =
                            jsmath::max(0.0, jsmath::min(1.0, stroke_width / 2.0 + 0.5 - d));
                        let ink = coverage * darkness;
                        r *= 1.0 - ink;
                        g *= 1.0 - ink;
                        b *= 1.0 - ink;
                    }
                    _ => {
                        let gain = effect_gain(effect, px, py);
                        r *= gain;
                        g *= gain;
                        b *= gain;
                    }
                }
                image.data[i] = clamp_to_byte(jsmath::round(r));
                image.data[i + 1] = clamp_to_byte(jsmath::round(g));
                image.data[i + 2] = clamp_to_byte(jsmath::round(b));
            }
        }
    }
}

/// Index pairs of Paeth's median-of-nine network; the median ends in slot 4.
const MEDIAN9_NETWORK: [(usize, usize); 19] = [
    (1, 2),
    (4, 5),
    (7, 8),
    (0, 1),
    (3, 4),
    (6, 7),
    (1, 2),
    (4, 5),
    (7, 8),
    (0, 3),
    (5, 8),
    (4, 7),
    (3, 6),
    (1, 4),
    (2, 5),
    (4, 7),
    (4, 2),
    (6, 4),
    (4, 2),
];

fn median9(mut p: [u8; 9]) -> u8 {
    for (a, b) in MEDIAN9_NETWORK {
        if p[a] > p[b] {
            p.swap(a, b);
        }
    }
    p[4]
}

/// Swap the board's grain for fresh grain of the same strength: a 3x3 median
/// takes the original out, keeping edges, then new noise goes back in. The
/// piece keeps the grain it was cut with, which then appears nowhere on the
/// board.
pub fn regrain(image: &mut RgbaImage, seed: &[u8]) -> Result<(), crate::PuzzleAssetsError> {
    let mut prng = create_prng(seed)?;
    let (width, height) = (image.width as usize, image.height as usize);
    let source = image.data.clone();
    let column = |x: isize| x.clamp(0, width as isize - 1) as usize * 4;
    let row = |y: isize| y.clamp(0, height as isize - 1) as usize * width * 4;
    for y in 0..height as isize {
        let rows = [row(y - 1), row(y), row(y + 1)];
        for x in 0..width as isize {
            let columns = [column(x - 1), column(x), column(x + 1)];
            let i = (y as usize * width + x as usize) * 4;
            let noise = (prng.next() - 0.5) * 2.0 * GRAIN_AMPLITUDE;
            for c in 0..3 {
                let mut window = [0u8; 9];
                let mut w = 0;
                for r in rows {
                    for k in columns {
                        window[w] = source[r + k + c];
                        w += 1;
                    }
                }
                image.data[i + c] =
                    clamp_to_byte(jsmath::round(f64::from(median9(window)) + noise));
            }
        }
    }
    Ok(())
}

/// A seed for [`regrain`], drawn from the render's own stream.
pub fn draw_regrain_seed(prng: &mut Prng) -> Vec<u8> {
    (0..SEED_BYTES).map(|_| prng.int(0, 255) as u8).collect()
}

#[cfg(test)]
pub(crate) fn effect_numbers(effect: &BoardEffect) -> Vec<f64> {
    let mut out = Vec::new();
    match effect {
        BoardEffect::Stripes {
            angle,
            period,
            amplitude,
        }
        | BoardEffect::Sawtooth {
            angle,
            period,
            amplitude,
        } => {
            out.extend([*angle, *period, *amplitude]);
        }
        BoardEffect::Waves {
            angle,
            period,
            amplitude,
            wavelength,
            sway,
        } => {
            out.extend([*angle, *period, *amplitude, *wavelength, *sway]);
        }
        BoardEffect::Polynomial {
            angle,
            period,
            amplitude,
            coefficients,
            mid,
            half_range,
        } => {
            out.extend([*angle, *period, *amplitude]);
            out.extend(coefficients.iter().copied());
            out.extend([*mid, *half_range]);
        }
        BoardEffect::Tangent {
            angle,
            period,
            amplitude,
            limit,
        } => {
            out.extend([*angle, *period, *amplitude, *limit]);
        }
        BoardEffect::Dots {
            spacing,
            radius,
            amplitude,
        } => out.extend([*spacing, *radius, *amplitude]),
        BoardEffect::Blotches { blotches } => {
            for b in blotches {
                out.extend([b.x, b.y, b.sigma, b.gain]);
            }
        }
        BoardEffect::Rings {
            x,
            y,
            period,
            amplitude,
        } => out.extend([*x, *y, *period, *amplitude]),
        BoardEffect::Swirl {
            x,
            y,
            degrees_per_turn,
            degrees_per_pixel,
        } => {
            out.extend([*x, *y, *degrees_per_turn, *degrees_per_pixel]);
        }
        BoardEffect::Scribbles {
            strokes,
            width,
            darkness,
        } => {
            for stroke in strokes {
                out.push(stroke.len() as f64);
                for p in stroke {
                    out.extend([p.x, p.y]);
                }
            }
            out.extend([*width, *darkness]);
        }
        BoardEffect::Cells { sites, softness } => {
            for s in sites {
                out.extend([s.x, s.y, s.hue, s.gain]);
            }
            out.push(*softness);
        }
        BoardEffect::Marble {
            octaves,
            angle,
            frequency,
            turbulence,
            amplitude,
            hue,
        } => {
            for o in octaves {
                out.extend([o.spacing, o.columns as f64, o.rows as f64]);
                out.extend(o.values.iter().copied());
            }
            out.extend([*angle, *frequency, *turbulence, *amplitude, *hue]);
        }
    }
    out
}
