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

//! Decoys: shallow indented jigsaw silhouettes scattered over the background so
//! a solver looking for "a jigsaw-shaped region" has many candidates. Edge and
//! body amplitudes come from [`PuzzleRenderSettings`](crate::PuzzleRenderSettings)
//! so operators can tune the confusion level per client.

use crate::background::clamp_to_byte;
use crate::jsmath;
use crate::notch::{coverage_from_distance, create_notch_shape, NotchShape};
use crate::presentation::{recess_shadow, towards_grey, RecessStyle};
use crate::prng::Prng;
use crate::types::{NotchPlacement, RgbaImage};

/// Minimum centre-to-centre distance from the real notch, in notch sizes. Zero:
/// the cut runs after decoy paint, so the real hole still wins visually.
const NOTCH_CLEARANCE: f64 = 0.0;

/// Placement retries per decoy before giving up on that slot.
const PLACEMENT_ATTEMPTS: u32 = 8;

/// How renderer 2+ lays out its decoys.
///
/// `lookalikes` decoys copy the real outline; every other decoy draws its own,
/// so the count comes from the difficulty level. The copies keep `clearance`
/// (centre to centre, in notch sizes) from the real hole and from each other,
/// since piled-up copies read as a cut deeper than the real one; the other
/// decoys only keep off the real hole.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct DecoyLayout {
    pub lookalikes: f64,
    pub clearance: f64,
    pub attempts: u32,
}

pub const DECOY_CLEARANCE: f64 = 1.0;
pub const DECOY_PLACEMENT_ATTEMPTS: u32 = 32;

/// Mirrors `HOLE_INNER_SHADOW` in `compose.rs`, smaller so decoys read as
/// shallower cuts than the real hole.
const DECOY_INNER_SHADOW: f64 = 0.35;

/// ±30% around the configured count, so a solver cannot key on "exactly N
/// jigsaw regions".
const COUNT_JITTER: f64 = 0.3;

/// Composite one decoy of `shape` centred on `(cx, cy)`, clipped at the frame
/// edge.
#[allow(clippy::too_many_arguments)]
pub fn paint_decoy_piece(
    background: &mut RgbaImage,
    shape: &NotchShape,
    size: u32,
    cx: f64,
    cy: f64,
    edge_darkness: f64,
    body_brightness: f64,
    hole_darken: f64,
    style: Option<&RecessStyle>,
) {
    let half = f64::from(size) / 2.0;
    let left = jsmath::round(cx - half);
    let top = jsmath::round(cy - half);
    let width = f64::from(background.width);
    let height = f64::from(background.height);

    for ly in 0..size {
        for lx in 0..size {
            let (lxf, lyf) = (f64::from(lx), f64::from(ly));
            let x = left + lxf;
            let y = top + lyf;
            if x < 0.0 || y < 0.0 || x >= width || y >= height {
                continue;
            }
            let d = shape.distance(lxf, lyf);
            let coverage = coverage_from_distance(d);
            if coverage <= 0.0 {
                continue;
            }

            let bi = (y as usize * background.width as usize + x as usize) * 4;
            let r = f64::from(background.data[bi]);
            let g = f64::from(background.data[bi + 1]);
            let b = f64::from(background.data[bi + 2]);

            // Multiplicative darken with an inner shadow, matching the real
            // cut, so the real hole is not the only deep region on the frame.
            let edge = match style {
                Some(style) => {
                    recess_shadow(d, lxf, lyf, f64::from(size), DECOY_INNER_SHADOW, style)
                }
                None if d > -3.0 => DECOY_INNER_SHADOW * (1.0 + d / 3.0),
                None => 0.0,
            };
            let factor = hole_darken * (1.0 - edge);
            let [sr, sg, sb] = match style {
                Some(style) => towards_grey(r, g, b, style.desaturate),
                None => [r, g, b],
            };
            let dr = sr * factor;
            let dg = sg * factor;
            let db = sb * factor;

            let edge_dark = if d > -3.0 {
                edge_darkness * (1.0 + d / 3.0)
            } else {
                0.0
            };
            let delta = body_brightness - edge_dark;

            let mix_r = r * (1.0 - coverage) + dr * coverage;
            let mix_g = g * (1.0 - coverage) + dg * coverage;
            let mix_b = b * (1.0 - coverage) + db * coverage;

            background.data[bi] = clamp_to_byte(jsmath::round(mix_r + delta * coverage));
            background.data[bi + 1] = clamp_to_byte(jsmath::round(mix_g + delta * coverage));
            background.data[bi + 2] = clamp_to_byte(jsmath::round(mix_b + delta * coverage));
        }
    }
}

/// `paintDecoys`'s options after `background` and `prng`.
#[derive(Clone, Copy, Debug)]
pub struct DecoyOptions<'a> {
    pub target_count: f64,
    pub shape: Option<&'a NotchShape>,
    pub notch_size: u32,
    pub notch: NotchPlacement,
    pub edge_darkness: f64,
    pub body_brightness: f64,
    pub hole_darken: f64,
    pub style: Option<&'a RecessStyle>,
    /// A decoy pinned at or beside the piece's start, unless it would sit on the real hole. A
    /// lookalike when the layout has lookalikes.
    pub start: Option<Centre>,
    pub layout: Option<DecoyLayout>,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Centre {
    pub cx: f64,
    pub cy: f64,
}

fn distance_squared(cx: f64, cy: f64, other: Centre) -> f64 {
    let dx = cx - other.cx;
    let dy = cy - other.cy;
    dx * dx + dy * dy
}

fn place(
    prng: &mut Prng,
    width: f64,
    height: f64,
    attempts: u32,
    clear_of: &[Centre],
    clearance_sq: f64,
) -> Option<Centre> {
    for _ in 0..attempts {
        let cx = prng.range(0.0, width);
        let cy = prng.range(0.0, height);
        let crowded = clear_of.iter().any(|other| {
            let dx = cx - other.cx;
            let dy = cy - other.cy;
            dx * dx + dy * dy < clearance_sq
        });
        if !crowded {
            return Some(Centre { cx, cy });
        }
    }
    None
}

/// Paint roughly `target_count` decoys. Without a `layout`, decoys avoid only
/// the real notch and may overlap each other, and every decoy takes `shape`
/// when one is given or otherwise draws its own. A slot that cannot be placed
/// within the allowed attempts is silently dropped.
pub fn paint_decoys(background: &mut RgbaImage, prng: &mut Prng, options: &DecoyOptions) {
    let target_count = options.target_count;
    if target_count <= 0.0 {
        return;
    }

    let jitter = 1.0 + prng.range(-COUNT_JITTER, COUNT_JITTER);
    let count = jsmath::max(0.0, jsmath::round(target_count * jitter));
    if count == 0.0 {
        return;
    }

    let notch_size = options.notch_size;
    let paint = |background: &mut RgbaImage, shape: &NotchShape, at: Centre| {
        paint_decoy_piece(
            background,
            shape,
            notch_size,
            at.cx,
            at.cy,
            options.edge_darkness,
            options.body_brightness,
            options.hole_darken,
            options.style,
        );
    };
    // Centres may sit anywhere on the frame; overhang is clipped by
    // `paint_decoy_piece`, matching the real piece.
    let width = f64::from(background.width);
    let height = f64::from(background.height);
    let target = Centre {
        cx: options.notch.target_x,
        cy: options.notch.target_y,
    };

    let start_clearance: f64 = options.layout.map_or(NOTCH_CLEARANCE, |layout| layout.clearance);
    let under_piece: Option<Centre> = options
        .start
        .filter(|start| distance_squared(start.cx, start.cy, target) >= jsmath::pow(f64::from(notch_size) * start_clearance, 2.0));
    let lookalike_under_piece: bool =
        under_piece.is_some() && options.shape.is_some() && options.layout.map_or(0.0, |layout| layout.lookalikes) > 0.0;
    if let Some(at) = under_piece {
        match (lookalike_under_piece, options.shape) {
            (true, Some(shape)) => paint(background, shape, at),
            _ => {
                let shape = create_notch_shape(prng, notch_size);
                paint(background, &shape, at);
            }
        }
    }
    let remaining: f64 = if under_piece.is_some() { count - 1.0 } else { count };

    let (Some(layout), Some(shared)) = (options.layout, options.shape) else {
        let notch_clearance_sq = jsmath::pow(f64::from(notch_size) * NOTCH_CLEARANCE, 2.0);
        let mut i = 0.0;
        while i < remaining {
            if let Some(at) = place(
                prng,
                width,
                height,
                PLACEMENT_ATTEMPTS,
                &[target],
                notch_clearance_sq,
            ) {
                match options.shape {
                    Some(shape) => paint(background, shape, at),
                    None => {
                        let shape = create_notch_shape(prng, notch_size);
                        paint(background, &shape, at);
                    }
                }
            }
            i += 1.0;
        }
        return;
    };

    let clearance_sq = jsmath::pow(f64::from(notch_size) * layout.clearance, 2.0);
    let lookalikes = jsmath::min(remaining, layout.lookalikes - if lookalike_under_piece { 1.0 } else { 0.0 });
    // Look-alikes go on last so the outlines a human compares stay intact
    // where the freely placed decoys overlap them.
    let mut i = lookalikes;
    while i < remaining {
        if let Some(at) = place(
            prng,
            width,
            height,
            layout.attempts,
            &[target],
            clearance_sq,
        ) {
            let shape = create_notch_shape(prng, notch_size);
            paint(background, &shape, at);
        }
        i += 1.0;
    }
    let mut spaced: Vec<Centre> = match under_piece {
        Some(under) => vec![target, under],
        None => vec![target],
    };
    let mut i = 0.0;
    while i < lookalikes {
        if let Some(at) = place(prng, width, height, layout.attempts, &spaced, clearance_sq) {
            spaced.push(at);
            paint(background, shared, at);
        }
        i += 1.0;
    }
}
