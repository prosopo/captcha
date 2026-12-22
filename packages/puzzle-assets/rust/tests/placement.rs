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

// Ported from src/tests/placement.unit.test.ts

use crate::{
    create_background, piece_mask, place_piece, render_puzzle_board, NotchPlacement, Point,
    PuzzleGeometry, RenderedPuzzleBoard, RgbaImage, DEFAULT_GEOMETRY, DEFAULT_RENDER_SETTINGS,
    PUZZLE_RENDERER_VERSION,
};

fn filled(width: u32, height: u32, rgba: [u8; 4]) -> RgbaImage {
    RgbaImage {
        data: rgba.repeat((width * height) as usize),
        width,
        height,
    }
}

fn pixel(image: &RgbaImage, x: u32, y: u32) -> [u8; 4] {
    let i = ((y * image.width + x) * 4) as usize;
    image.data[i..i + 4].try_into().unwrap()
}

mod place_piece {
    use super::*;

    #[test]
    fn covers_the_board_where_the_piece_is_opaque_and_leaves_the_rest() {
        let mut board = filled(10, 10, [0, 0, 0, 255]);
        let piece = filled(4, 4, [200, 100, 50, 255]);
        place_piece(&mut board, &piece, 5.0, 5.0);
        assert_eq!(pixel(&board, 4, 4), [200, 100, 50, 255]);
        assert_eq!(pixel(&board, 0, 0), [0, 0, 0, 255]);
    }

    #[test]
    fn blends_on_partial_alpha_and_ignores_transparent_pixels() {
        let mut board = filled(4, 4, [0, 0, 0, 255]);
        let mut piece = filled(4, 4, [200, 200, 200, 0]);
        piece.data[0..4].copy_from_slice(&[200, 200, 200, 128]);
        place_piece(&mut board, &piece, 2.0, 2.0);
        assert_eq!(pixel(&board, 0, 0)[0], 100);
        assert_eq!(pixel(&board, 1, 0), [0, 0, 0, 255]);
    }

    #[test]
    fn drops_piece_pixels_that_fall_off_the_board() {
        let mut board = filled(4, 4, [0, 0, 0, 255]);
        let piece = filled(4, 4, [255, 255, 255, 255]);
        place_piece(&mut board, &piece, 0.0, 0.0);
        assert_eq!(pixel(&board, 1, 1), [255, 255, 255, 255]);
        assert_eq!(pixel(&board, 2, 2), [0, 0, 0, 255]);
    }
}

mod piece_mask {
    use super::*;

    #[test]
    fn is_the_piece_alpha_channel_in_row_order() {
        let mut piece = filled(2, 2, [1, 2, 3, 0]);
        piece.data[3] = 10;
        piece.data[15] = 255;
        assert_eq!(piece_mask(&piece), vec![10, 0, 0, 255]);
    }
}

mod render_puzzle_board {
    use super::*;

    const GEOMETRY: PuzzleGeometry = PuzzleGeometry {
        piece_size: Some(60),
        ..DEFAULT_GEOMETRY
    };

    fn render(start: Point) -> RenderedPuzzleBoard {
        let background_seed = hex::decode("00112233445566778899aabbccddeeff").unwrap();
        let seed = hex::decode("ffeeddccbbaa99887766554433221100").unwrap();
        render_puzzle_board(
            create_background(&GEOMETRY, &background_seed).unwrap(),
            &NotchPlacement {
                target_x: 200.0,
                target_y: 100.0,
            },
            start,
            &GEOMETRY,
            &DEFAULT_RENDER_SETTINGS,
            Some(seed),
            PUZZLE_RENDERER_VERSION,
        )
        .unwrap()
    }

    #[test]
    fn returns_a_square_mask_the_size_of_the_piece_with_an_opaque_middle() {
        let rendered = render(Point { x: 60.0, y: 100.0 });
        assert_eq!(rendered.piece_size, 60);
        assert_eq!(rendered.mask.len(), 60 * 60);
        assert_eq!(rendered.mask[30 * 60 + 30], 255);
    }

    #[test]
    fn draws_the_piece_into_the_board_where_it_starts() {
        let here = render(Point { x: 60.0, y: 100.0 });
        let there = render(Point { x: 60.0, y: 60.0 });
        assert_eq!(here.mask, there.mask);
        let decode = |webp: &[u8]| webp::Decoder::new(webp).decode().unwrap().to_vec();
        assert_ne!(decode(&here.board), decode(&there.board));
    }
}
