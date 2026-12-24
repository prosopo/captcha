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

//! Procedural imagery for the slider puzzle captcha: a seeded mesh-gradient
//! background, decoy silhouettes, and the notch cut that yields the piece.
//! Port of `@prosopo/puzzle-assets`; pixels are identical to the TS for the
//! same seeds and inputs.

mod background;
mod compose;
mod contrast;
mod decoys;
mod draw;
mod encode;
mod fdlibm;
mod jsmath;
mod notch;
mod palette;
mod placement;
mod presentation;
mod prng;
mod types;

#[cfg(test)]
mod equivalence;
#[cfg(test)]
mod tests;

use std::fmt;

pub use background::generate_background;
pub use compose::{cut_notch, piece_rim_geometry, PieceRimGeometry};
pub use contrast::{
    best_pair_contrast, contrast_ratio, relative_luminance, simulate_vision, worst_case_contrast,
    VisionType, VISION_TYPES,
};
pub use decoys::{
    paint_decoy_piece, paint_decoys, Centre, DecoyLayout, DecoyOptions, DECOY_CLEARANCE,
    DECOY_PLACEMENT_ATTEMPTS,
};
pub use draw::{draw_puzzle, PUZZLE_RENDERER_VERSION};
pub use encode::{encode_background, encode_piece, encode_png, to_data_uri};
pub use notch::{coverage_from_distance, create_notch_shape, NotchShape};
pub use palette::{draw_palette, hsl_to_rgb, Rgb, MIN_PALETTE_CONTRAST};
pub use placement::{piece_mask, place_piece, region_under_piece};
pub use presentation::{
    apply_effects, draw_regrain_seed, recess_shadow, regrain, sample_presentation, towards_grey,
    Blotch, BoardEffect, CellSite, EffectKind, NoiseLattice, Point, Presentation, RecessStyle,
    Stroke, EVEN_RECESS_STYLE,
};
pub use prng::{create_prng, create_seed, Prng, SEED_BYTES};
pub use types::{
    NotchPlacement, PuzzleGeometry, PuzzleRenderSettings, PuzzleRendererVersion, RenderedPuzzle,
    RenderedPuzzleBoard, RenderedPuzzleRgba, RgbaImage,
};

/// The errors the TS throws, plus encoder failures (sharp's in the TS).
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum PuzzleAssetsError {
    SeedTooShort { len: usize },
    EmptyPick,
    Encode(String),
}

impl fmt::Display for PuzzleAssetsError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            PuzzleAssetsError::SeedTooShort { len } => write!(
                f,
                "puzzle-assets: seed must be at least {SEED_BYTES} bytes, got {len}"
            ),
            PuzzleAssetsError::EmptyPick => {
                f.write_str("puzzle-assets: cannot pick from an empty list")
            }
            PuzzleAssetsError::Encode(message) => {
                write!(f, "puzzle-assets: encode failed: {message}")
            }
        }
    }
}

impl std::error::Error for PuzzleAssetsError {}

/// Matches the widget's container, so the generator and the provider agree on
/// geometry without restating it.
pub const DEFAULT_GEOMETRY: PuzzleGeometry = PuzzleGeometry {
    width: 300,
    height: 200,
    notch_size: 44,
    piece_size: None,
};

/// Defaults for the per-render tunables, overridable per client and per
/// traffic category.
pub const DEFAULT_RENDER_SETTINGS: PuzzleRenderSettings = PuzzleRenderSettings {
    decoy_count: 3.0,
    decoy_edge_darkness: 12.0,
    decoy_body_brightness: 4.0,
    lookalike_decoys: Some(0.0),
    hole_darken: 0.55,
    decoy_hole_darken: 0.84,
};

/// A fresh background. Single-use by contract: serving one background with two
/// notch positions lets an attacker diff the composites and read both targets.
pub fn create_background(
    geometry: &PuzzleGeometry,
    seed: &[u8],
) -> Result<RgbaImage, PuzzleAssetsError> {
    let mut prng = create_prng(seed)?;
    Ok(generate_background(
        &mut prng,
        geometry.width,
        geometry.height,
    ))
}

/// `renderPuzzleToRgba` in `browser.ts`: decoys, then the cut, without encoding.
/// `seed` defaults to a fresh one, which is returned for the captcha record.
pub fn render_puzzle_to_rgba(
    mut background: RgbaImage,
    placement: &NotchPlacement,
    geometry: &PuzzleGeometry,
    settings: &PuzzleRenderSettings,
    seed: Option<Vec<u8>>,
    renderer_version: PuzzleRendererVersion,
    start: Option<Point>,
) -> Result<RenderedPuzzleRgba, PuzzleAssetsError> {
    let seed = seed.unwrap_or_else(create_seed);
    let mut prng = create_prng(&seed)?;
    let piece_size = geometry.piece_size.unwrap_or(geometry.notch_size);
    let piece = draw_puzzle(
        &mut background,
        placement,
        piece_size,
        settings,
        &mut prng,
        renderer_version,
        start,
    )?;
    Ok(RenderedPuzzleRgba {
        background,
        piece,
        piece_size,
        seed,
    })
}

/// Cut a notch at `placement` and encode both halves. `start` is where the widget will draw
/// the piece, which a board from version 3 has a decoy under or beside. Consumes `background`.
pub fn render_puzzle(
    background: RgbaImage,
    placement: &NotchPlacement,
    geometry: &PuzzleGeometry,
    settings: &PuzzleRenderSettings,
    seed: Option<Vec<u8>>,
    renderer_version: PuzzleRendererVersion,
    start: Option<Point>,
) -> Result<RenderedPuzzle, PuzzleAssetsError> {
    let rendered = render_puzzle_to_rgba(
        background,
        placement,
        geometry,
        settings,
        seed,
        renderer_version,
        start,
    )?;
    Ok(RenderedPuzzle {
        background: encode_background(&rendered.background)?,
        piece: encode_piece(&rendered.piece)?,
        piece_size: rendered.piece_size,
        seed: rendered.seed,
        renderer_version,
    })
}

/// Cut a notch at `placement`, draw the piece back onto the board centred on
/// `start`, and encode the board. The piece leaves as its mask alone; the
/// widget lifts the piece's pixels out of the board with it. Consumes
/// `background`.
pub fn render_puzzle_board(
    background: RgbaImage,
    placement: &NotchPlacement,
    start: Point,
    geometry: &PuzzleGeometry,
    settings: &PuzzleRenderSettings,
    seed: Option<Vec<u8>>,
    renderer_version: PuzzleRendererVersion,
) -> Result<RenderedPuzzleBoard, PuzzleAssetsError> {
    let mut rendered = render_puzzle_to_rgba(
        background,
        placement,
        geometry,
        settings,
        seed,
        renderer_version,
        Some(start),
    )?;
    place_piece(&mut rendered.background, &rendered.piece, start.x, start.y);
    Ok(RenderedPuzzleBoard {
        board: encode_background(&rendered.background)?,
        mask: piece_mask(&rendered.piece),
        piece_size: rendered.piece_size,
        seed: rendered.seed,
        renderer_version,
    })
}

/// Generate, cut and encode in one call. Both seeds are needed to replay a
/// served challenge; each defaults to a fresh one.
pub fn create_puzzle(
    placement: &NotchPlacement,
    geometry: &PuzzleGeometry,
    settings: &PuzzleRenderSettings,
    background_seed: Option<Vec<u8>>,
    render_seed: Option<Vec<u8>>,
    renderer_version: PuzzleRendererVersion,
) -> Result<RenderedPuzzle, PuzzleAssetsError> {
    let background_seed = background_seed.unwrap_or_else(create_seed);
    let background = create_background(geometry, &background_seed)?;
    render_puzzle(
        background,
        placement,
        geometry,
        settings,
        render_seed,
        renderer_version,
        None,
    )
}
