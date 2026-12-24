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

//! startDecoy.unit.test.ts.

use crate::{
    create_background, region_under_piece, render_puzzle_to_rgba, NotchPlacement, Point, PuzzleRenderSettings,
    PuzzleRendererVersion, RgbaImage, DEFAULT_GEOMETRY, DEFAULT_RENDER_SETTINGS,
};

const LOOKALIKES: PuzzleRenderSettings = PuzzleRenderSettings { lookalike_decoys: Some(3.0), ..DEFAULT_RENDER_SETTINGS };
const PLACEMENT: NotchPlacement = NotchPlacement { target_x: 220.0, target_y: 90.0 };
const START: Point = Point { x: 60.0, y: 110.0 };
const PIECE: u32 = DEFAULT_GEOMETRY.notch_size;

fn background_seed() -> Vec<u8> {
    hex::decode("00112233445566778899aabbccddeeff").unwrap()
}

fn render_seed() -> Vec<u8> {
    hex::decode("ffeeddccbbaa99887766554433221100").unwrap()
}

fn board(version: PuzzleRendererVersion, start: Option<Point>, settings: &PuzzleRenderSettings) -> RgbaImage {
    render_puzzle_to_rgba(
        create_background(&DEFAULT_GEOMETRY, &background_seed()).unwrap(),
        &PLACEMENT,
        &DEFAULT_GEOMETRY,
        settings,
        Some(render_seed()),
        version,
        start,
    )
    .unwrap()
    .background
}

/// The board around the start, a piece and a half wide, so an overlapping decoy falls inside.
fn around_start(image: &RgbaImage) -> RgbaImage {
    region_under_piece(image, (f64::from(PIECE) * 2.5).round() as u32, START.x, START.y)
}

fn brightness(image: &RgbaImage) -> f64 {
    let pixels: usize = (image.width * image.height) as usize;
    let sum: f64 = image.data.chunks_exact(4).take(pixels).map(|pixel| f64::from(pixel[0]) + f64::from(pixel[1])).sum();
    sum / pixels as f64
}

const DEFAULT: &PuzzleRenderSettings = &DEFAULT_RENDER_SETTINGS;

#[test]
fn darkens_the_board_under_the_start_from_renderer_3() {
    let under = |image: &RgbaImage| brightness(&region_under_piece(image, PIECE, START.x, START.y));
    assert!(under(&board(PuzzleRendererVersion::V3, Some(START), DEFAULT)) < under(&board(PuzzleRendererVersion::V3, None, DEFAULT)));
}

#[test]
fn leaves_renderers_1_and_2_as_they_were_served() {
    for version in [PuzzleRendererVersion::V1, PuzzleRendererVersion::V2] {
        assert_eq!(board(version, Some(START), DEFAULT).data, board(version, None, DEFAULT).data);
    }
}

#[test]
fn leaves_the_start_decoy_out_when_the_start_sits_on_the_real_hole() {
    let on_target: Point = Point { x: PLACEMENT.target_x, y: PLACEMENT.target_y };
    assert_eq!(board(PuzzleRendererVersion::V3, Some(on_target), DEFAULT).data, board(PuzzleRendererVersion::V3, None, DEFAULT).data);
}

#[test]
fn redraws_the_same_renderer_3_board_from_the_same_stored_inputs() {
    assert_eq!(board(PuzzleRendererVersion::V3, Some(START), DEFAULT).data, board(PuzzleRendererVersion::V3, Some(START), DEFAULT).data);
}

#[test]
fn darkens_the_board_around_the_start_on_renderer_4_puzzles_with_lookalikes() {
    assert!(brightness(&around_start(&board(PuzzleRendererVersion::V4, Some(START), &LOOKALIKES))) < brightness(&around_start(&board(PuzzleRendererVersion::V4, None, &LOOKALIKES))));
}

#[test]
fn leaves_renderer_4_puzzles_without_lookalikes_alone() {
    assert_eq!(board(PuzzleRendererVersion::V4, Some(START), DEFAULT).data, board(PuzzleRendererVersion::V4, None, DEFAULT).data);
}

#[test]
fn redraws_the_same_renderer_4_board_from_the_same_stored_inputs() {
    assert_eq!(board(PuzzleRendererVersion::V4, Some(START), &LOOKALIKES).data, board(PuzzleRendererVersion::V4, Some(START), &LOOKALIKES).data);
}

#[test]
fn draws_something_other_than_renderer_3_from_the_same_inputs() {
    assert_ne!(board(PuzzleRendererVersion::V4, Some(START), &LOOKALIKES).data, board(PuzzleRendererVersion::V3, Some(START), &LOOKALIKES).data);
}
