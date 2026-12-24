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

//! The drawing pipeline per renderer version, matching `draw.ts`.

use crate::compose::cut_notch;
use crate::decoys::{
    paint_decoys, Centre, DecoyLayout, DecoyOptions, DECOY_CLEARANCE, DECOY_PLACEMENT_ATTEMPTS,
};
use crate::notch::create_notch_shape;
use crate::jsmath;
use crate::presentation::{apply_effects, draw_regrain_seed, regrain, sample_presentation, Point};
use crate::prng::Prng;
use crate::types::{NotchPlacement, PuzzleRenderSettings, PuzzleRendererVersion, RgbaImage};
use crate::PuzzleAssetsError;

pub const PUZZLE_RENDERER_VERSION: PuzzleRendererVersion = PuzzleRendererVersion::V4;

/// From version 4, on a board with lookalike decoys one of them is placed where the piece
/// overlaps it at its start: offset from the start by this share of the piece's size, so part
/// of it shows around the piece on the board and the rest once the piece is lifted.
const START_DECOY_OFFSET: (f64, f64) = (0.5, 0.75);

fn overlapping_start(prng: &mut Prng, start: Point, piece_size: u32, width: u32, height: u32) -> Centre {
    let angle: f64 = prng.range(0.0, 2.0 * std::f64::consts::PI);
    let distance: f64 = f64::from(piece_size) * prng.range(START_DECOY_OFFSET.0, START_DECOY_OFFSET.1);
    let clamp = |value: f64, max: u32| jsmath::min(jsmath::max(value, 0.0), f64::from(max));
    Centre {
        cx: clamp(start.x + jsmath::cos(angle) * distance, width),
        cy: clamp(start.y + jsmath::sin(angle) * distance, height),
    }
}

/// Paint the decoys and cut the notch into `background`, returning the piece.
///
/// Each version consumes `prng` in its own order, so a stored seed only
/// reproduces a puzzle when redrawn with the version that served it.
pub fn draw_puzzle(
    background: &mut RgbaImage,
    placement: &NotchPlacement,
    piece_size: u32,
    settings: &PuzzleRenderSettings,
    prng: &mut Prng,
    version: PuzzleRendererVersion,
    start: Option<Point>,
) -> Result<RgbaImage, PuzzleAssetsError> {
    let presented = version >= PuzzleRendererVersion::V2;
    let presentation =
        presented.then(|| sample_presentation(prng, background.width, background.height));
    let shared_shape = presented.then(|| create_notch_shape(prng, piece_size));
    let style = presentation.as_ref().map(|p| &p.recess);
    let start_decoy: Option<Centre> = match (start, version) {
        (Some(start), PuzzleRendererVersion::V3) => Some(Centre { cx: start.x, cy: start.y }),
        (Some(start), version) if version >= PuzzleRendererVersion::V4 && settings.lookalike_decoys.unwrap_or(0.0) > 0.0 => {
            Some(overlapping_start(prng, start, piece_size, background.width, background.height))
        }
        _ => None,
    };
    // Decoys go on first so the real cut sits on top of any overlap and
    // always reads as the deepest, darkest region on the board.
    paint_decoys(
        background,
        prng,
        &DecoyOptions {
            target_count: settings.decoy_count,
            shape: shared_shape.as_ref(),
            notch_size: piece_size,
            notch: *placement,
            edge_darkness: settings.decoy_edge_darkness,
            body_brightness: settings.decoy_body_brightness,
            hole_darken: settings.decoy_hole_darken,
            style,
            start: start_decoy,
            layout: presented.then(|| DecoyLayout {
                lookalikes: settings.lookalike_decoys.unwrap_or(0.0),
                clearance: DECOY_CLEARANCE,
                attempts: DECOY_PLACEMENT_ATTEMPTS,
            }),
        },
    );
    let shape = match shared_shape {
        Some(shape) => shape,
        None => create_notch_shape(prng, piece_size),
    };
    let mut piece = cut_notch(
        prng,
        background,
        &shape,
        piece_size,
        placement,
        settings.hole_darken,
        style,
    );
    let Some(presentation) = presentation else {
        return Ok(piece);
    };

    regrain(background, &draw_regrain_seed(prng))?;
    apply_effects(background, &presentation.effects, 0.0, 0.0);
    apply_effects(
        &mut piece,
        &presentation.effects,
        presentation.piece_offset.x,
        presentation.piece_offset.y,
    );
    Ok(piece)
}
