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

//! Delivering the piece inside the board, matching `placement.ts`.

use crate::background::clamp_to_byte;
use crate::jsmath;
use crate::types::RgbaImage;

/// Draw `piece` onto `board` centred on `(centre_x, centre_y)`, blending on the
/// piece's alpha. Pixels falling outside the board are dropped.
pub fn place_piece(board: &mut RgbaImage, piece: &RgbaImage, centre_x: f64, centre_y: f64) {
    let left = jsmath::round(centre_x - f64::from(piece.width) / 2.0) as i64;
    let top = jsmath::round(centre_y - f64::from(piece.height) / 2.0) as i64;
    let (board_width, board_height) = (i64::from(board.width), i64::from(board.height));
    for py in 0..i64::from(piece.height) {
        let y = top + py;
        if y < 0 || y >= board_height {
            continue;
        }
        for px in 0..i64::from(piece.width) {
            let x = left + px;
            if x < 0 || x >= board_width {
                continue;
            }
            let pi = ((py * i64::from(piece.width) + px) * 4) as usize;
            let alpha = f64::from(piece.data[pi + 3]) / 255.0;
            if alpha <= 0.0 {
                continue;
            }
            let bi = ((y * board_width + x) * 4) as usize;
            for c in 0..3 {
                let under = f64::from(board.data[bi + c]);
                let over = f64::from(piece.data[pi + c]);
                board.data[bi + c] = clamp_to_byte(jsmath::round(under + (over - under) * alpha));
            }
        }
    }
}

/// The piece's alpha channel, one byte per pixel, row-major.
pub fn piece_mask(piece: &RgbaImage) -> Vec<u8> {
    piece.data.chunks_exact(4).map(|pixel| pixel[3]).collect()
}

/// `regionUnderPiece`: the `size` square of `board` that [`place_piece`] would cover when
/// centred on `centre_x`, `centre_y`, transparent where it falls off the board.
pub fn region_under_piece(board: &RgbaImage, size: u32, centre_x: f64, centre_y: f64) -> RgbaImage {
    let left = jsmath::round(centre_x - f64::from(size) / 2.0) as i64;
    let top = jsmath::round(centre_y - f64::from(size) / 2.0) as i64;
    let (board_width, board_height) = (i64::from(board.width), i64::from(board.height));
    let side: usize = size as usize;
    let mut data: Vec<u8> = vec![0; side * side * 4];
    for py in 0..i64::from(size) {
        let y = top + py;
        if y < 0 || y >= board_height {
            continue;
        }
        for px in 0..i64::from(size) {
            let x = left + px;
            if x < 0 || x >= board_width {
                continue;
            }
            let from = ((y * board_width + x) * 4) as usize;
            let to = ((py * i64::from(size) + px) * 4) as usize;
            data[to..to + 4].copy_from_slice(&board.data[from..from + 4]);
        }
    }
    RgbaImage { width: size, height: size, data }
}
