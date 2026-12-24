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

// Ported from rust/equivalence/vectors.json, generated from the TS by rust/equivalence/generate.ts

use serde::Deserialize;
use sha2::{Digest, Sha256};

use crate::presentation::effect_numbers;
use crate::{
    apply_effects, best_pair_contrast, contrast_ratio, coverage_from_distance, create_notch_shape,
    create_prng, cut_notch, draw_palette, draw_regrain_seed, generate_background, hsl_to_rgb,
    jsmath, paint_decoy_piece, paint_decoys, piece_mask, piece_rim_geometry, place_piece,
    recess_shadow, regrain, relative_luminance, render_puzzle_to_rgba, sample_presentation,
    simulate_vision, towards_grey, worst_case_contrast, Blotch, BoardEffect, CellSite, Centre, DecoyLayout,
    DecoyOptions, NoiseLattice, NotchPlacement, Point, PuzzleAssetsError, PuzzleGeometry,
    PuzzleRenderSettings, PuzzleRendererVersion, RecessStyle, Rgb, RgbaImage,
    DEFAULT_RENDER_SETTINGS, PUZZLE_RENDERER_VERSION, VISION_TYPES,
};

const VECTORS: &str = include_str!("equivalence/vectors.json");

/// IEEE-754 bits as big-endian hex.
type Bits = String;

fn f(bits: &str) -> f64 {
    f64::from_bits(u64::from_str_radix(bits, 16).expect("hex float bits"))
}

fn same(actual: f64, expected: &str, context: &str) {
    assert_eq!(
        actual.to_bits(),
        f(expected).to_bits(),
        "{context}: got {actual:e}, want {:e}",
        f(expected)
    );
}

fn seed(hex_seed: &str) -> Vec<u8> {
    hex::decode(hex_seed).expect("hex seed")
}

#[derive(Deserialize)]
struct ImageDigest {
    width: u32,
    height: u32,
    sha256: String,
}

fn check_image(image: &RgbaImage, expected: &ImageDigest, context: &str) {
    assert_eq!(
        (image.width, image.height),
        (expected.width, expected.height),
        "{context}: dimensions"
    );
    assert_eq!(
        hex::encode(Sha256::digest(&image.data)),
        expected.sha256,
        "{context}: pixels"
    );
}

#[derive(Deserialize)]
struct MathVectors {
    exp: Vec<(Bits, Bits)>,
    pow: Vec<(Bits, Bits, Bits)>,
    hypot: Vec<(Bits, Bits, Bits)>,
    round: Vec<(Bits, Bits)>,
}

#[derive(Deserialize)]
struct IntDraw {
    min: i64,
    max: i64,
    value: i64,
}

#[derive(Deserialize)]
struct RangeDraw {
    min: f64,
    max: f64,
    value: Bits,
}

#[derive(Deserialize)]
struct PickDraw {
    length: usize,
    index: usize,
}

#[derive(Deserialize)]
struct PrngVector {
    seed: String,
    uint32: Vec<u32>,
    next: Vec<Bits>,
    int: Vec<IntDraw>,
    range: Vec<RangeDraw>,
    pick: Vec<PickDraw>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct PrngError {
    seed_length: usize,
    message: String,
}

#[derive(Deserialize)]
struct HslVector {
    h: f64,
    s: f64,
    l: f64,
    rgb: [Bits; 3],
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ContrastVector {
    a: [f64; 3],
    b: [f64; 3],
    luminance_a: Bits,
    contrast: Bits,
    worst_case: Bits,
    simulated_a: Vec<[Bits; 3]>,
}

#[derive(Deserialize)]
struct BestPairVector {
    colours: Vec<[Bits; 3]>,
    best: Bits,
}

#[derive(Deserialize)]
struct RimGeometryVector {
    size: f64,
    plateau: Bits,
    width: Bits,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct PaletteVector {
    seed: String,
    count: usize,
    colours: Vec<[Bits; 3]>,
    next_after: Bits,
}

#[derive(Deserialize)]
struct ShapeSample {
    x: f64,
    y: f64,
    d: Bits,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ShapeVector {
    seed: String,
    size: u32,
    grid_sha256: String,
    samples: Vec<ShapeSample>,
    next_after: Bits,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct BackgroundVector {
    seed: String,
    width: u32,
    height: u32,
    image: ImageDigest,
    next_after: Bits,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Placement {
    target_x: f64,
    target_y: f64,
}

impl Placement {
    fn to_placement(&self) -> NotchPlacement {
        NotchPlacement {
            target_x: self.target_x,
            target_y: self.target_y,
        }
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct DecoyVector {
    background_seed: String,
    decoy_seed: String,
    width: u32,
    height: u32,
    target_count: f64,
    notch_size: u32,
    notch: Placement,
    edge_darkness: f64,
    body_brightness: f64,
    hole_darken: f64,
    image: ImageDigest,
    next_after: Bits,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct DecoyPieceVector {
    background_seed: String,
    decoy_seed: String,
    size: u32,
    cx: f64,
    cy: f64,
    edge_darkness: f64,
    body_brightness: f64,
    hole_darken: f64,
    image: ImageDigest,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CutVector {
    seed: String,
    width: u32,
    height: u32,
    size: u32,
    placement: Placement,
    hole_darken: f64,
    background: ImageDigest,
    piece: ImageDigest,
    next_after: Bits,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Geometry {
    width: u32,
    height: u32,
    notch_size: u32,
    piece_size: Option<u32>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Settings {
    decoy_count: f64,
    decoy_edge_darkness: f64,
    decoy_body_brightness: f64,
    hole_darken: f64,
    decoy_hole_darken: f64,
    lookalike_decoys: Option<f64>,
}

impl Settings {
    fn to_settings(&self) -> PuzzleRenderSettings {
        PuzzleRenderSettings {
            decoy_count: self.decoy_count,
            decoy_edge_darkness: self.decoy_edge_darkness,
            decoy_body_brightness: self.decoy_body_brightness,
            lookalike_decoys: self.lookalike_decoys,
            hole_darken: self.hole_darken,
            decoy_hole_darken: self.decoy_hole_darken,
        }
    }
}

impl Geometry {
    fn to_geometry(&self) -> PuzzleGeometry {
        PuzzleGeometry {
            width: self.width,
            height: self.height,
            notch_size: self.notch_size,
            piece_size: self.piece_size,
        }
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct RenderVector {
    background_seed: String,
    render_seed: String,
    geometry: Geometry,
    settings: Settings,
    placement: Placement,
    background: ImageDigest,
    piece: ImageDigest,
    piece_size: u32,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Vectors {
    math: MathVectors,
    prng: Vec<PrngVector>,
    prng_errors: Vec<PrngError>,
    pick_empty_error: String,
    hsl_to_rgb: Vec<HslVector>,
    contrast: Vec<ContrastVector>,
    best_pair: Vec<BestPairVector>,
    coverage: Vec<(Bits, Bits)>,
    rim_geometry: Vec<RimGeometryVector>,
    palettes: Vec<PaletteVector>,
    shapes: Vec<ShapeVector>,
    backgrounds: Vec<BackgroundVector>,
    decoys: Vec<DecoyVector>,
    decoy_pieces: Vec<DecoyPieceVector>,
    cuts: Vec<CutVector>,
    renders: Vec<RenderVector>,
    trig: TrigVectors,
    presentations: Vec<PresentationVector>,
    recess_shadows: Vec<ScalarVector>,
    towards_grey: Vec<GreyVector>,
    fixed_effects: Vec<FixedEffectVector>,
    sampled_effects: Vec<SampledEffectVector>,
    regrains: Vec<RegrainVector>,
    regrain_seeds: Vec<RegrainSeedVector>,
    styled_decoys: Vec<StyledDecoyVector>,
    styled_decoy_pieces: Vec<StyledDecoyPieceVector>,
    styled_cuts: Vec<StyledCutVector>,
    renderer_version: u8,
    default_settings: Settings,
    renders_v2: Vec<RenderV2Vector>,
    placements: Vec<PlacementVector>,
}

#[derive(Deserialize)]
struct TrigVectors {
    sin: Vec<(Bits, Bits)>,
    cos: Vec<(Bits, Bits)>,
    tan: Vec<(Bits, Bits)>,
    atan2: Vec<(Bits, Bits, Bits)>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct PresentationVector {
    seed: String,
    width: u32,
    height: u32,
    recess: [Bits; 3],
    kinds: Vec<String>,
    numbers_sha256: String,
    piece_offset: [Bits; 2],
    next_after: Bits,
}

#[derive(Deserialize)]
struct ScalarVector {
    inputs: Vec<Bits>,
    value: Bits,
}

#[derive(Deserialize)]
struct GreyVector {
    inputs: Vec<Bits>,
    value: [Bits; 3],
}

#[derive(Deserialize)]
struct JsPoint {
    x: f64,
    y: f64,
}

#[derive(Deserialize)]
struct JsBlotch {
    x: f64,
    y: f64,
    sigma: f64,
    gain: f64,
}

#[derive(Deserialize)]
struct JsCellSite {
    x: f64,
    y: f64,
    hue: f64,
    gain: f64,
}

#[derive(Deserialize)]
struct JsLattice {
    spacing: f64,
    columns: usize,
    rows: usize,
    values: Vec<f64>,
}

/// `BoardEffect` as the TS serialises it.
#[derive(Deserialize)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
enum JsEffect {
    Stripes {
        angle: f64,
        period: f64,
        amplitude: f64,
    },
    Waves {
        angle: f64,
        period: f64,
        amplitude: f64,
        wavelength: f64,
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
        coefficients: Vec<f64>,
        mid: f64,
        half_range: f64,
    },
    Tangent {
        angle: f64,
        period: f64,
        amplitude: f64,
        limit: f64,
    },
    Dots {
        spacing: f64,
        radius: f64,
        amplitude: f64,
    },
    Blotches {
        blotches: Vec<JsBlotch>,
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
        degrees_per_turn: f64,
        degrees_per_pixel: f64,
    },
    Scribbles {
        strokes: Vec<Vec<JsPoint>>,
        width: f64,
        darkness: f64,
    },
    Cells {
        sites: Vec<JsCellSite>,
        softness: f64,
    },
    Marble {
        octaves: Vec<JsLattice>,
        angle: f64,
        frequency: f64,
        turbulence: f64,
        amplitude: f64,
        hue: f64,
    },
}

impl JsEffect {
    fn to_effect(&self) -> BoardEffect {
        match self {
            JsEffect::Stripes {
                angle,
                period,
                amplitude,
            } => BoardEffect::Stripes {
                angle: *angle,
                period: *period,
                amplitude: *amplitude,
            },
            JsEffect::Waves {
                angle,
                period,
                amplitude,
                wavelength,
                sway,
            } => BoardEffect::Waves {
                angle: *angle,
                period: *period,
                amplitude: *amplitude,
                wavelength: *wavelength,
                sway: *sway,
            },
            JsEffect::Sawtooth {
                angle,
                period,
                amplitude,
            } => BoardEffect::Sawtooth {
                angle: *angle,
                period: *period,
                amplitude: *amplitude,
            },
            JsEffect::Polynomial {
                angle,
                period,
                amplitude,
                coefficients,
                mid,
                half_range,
            } => BoardEffect::Polynomial {
                angle: *angle,
                period: *period,
                amplitude: *amplitude,
                coefficients: coefficients.clone(),
                mid: *mid,
                half_range: *half_range,
            },
            JsEffect::Tangent {
                angle,
                period,
                amplitude,
                limit,
            } => BoardEffect::Tangent {
                angle: *angle,
                period: *period,
                amplitude: *amplitude,
                limit: *limit,
            },
            JsEffect::Dots {
                spacing,
                radius,
                amplitude,
            } => BoardEffect::Dots {
                spacing: *spacing,
                radius: *radius,
                amplitude: *amplitude,
            },
            JsEffect::Blotches { blotches } => BoardEffect::Blotches {
                blotches: blotches
                    .iter()
                    .map(|b| Blotch {
                        x: b.x,
                        y: b.y,
                        sigma: b.sigma,
                        gain: b.gain,
                    })
                    .collect(),
            },
            JsEffect::Rings {
                x,
                y,
                period,
                amplitude,
            } => BoardEffect::Rings {
                x: *x,
                y: *y,
                period: *period,
                amplitude: *amplitude,
            },
            JsEffect::Swirl {
                x,
                y,
                degrees_per_turn,
                degrees_per_pixel,
            } => BoardEffect::Swirl {
                x: *x,
                y: *y,
                degrees_per_turn: *degrees_per_turn,
                degrees_per_pixel: *degrees_per_pixel,
            },
            JsEffect::Scribbles {
                strokes,
                width,
                darkness,
            } => BoardEffect::Scribbles {
                strokes: strokes
                    .iter()
                    .map(|s| s.iter().map(|p| Point { x: p.x, y: p.y }).collect())
                    .collect(),
                width: *width,
                darkness: *darkness,
            },
            JsEffect::Cells { sites, softness } => BoardEffect::Cells {
                sites: sites
                    .iter()
                    .map(|s| CellSite {
                        x: s.x,
                        y: s.y,
                        hue: s.hue,
                        gain: s.gain,
                    })
                    .collect(),
                softness: *softness,
            },
            JsEffect::Marble {
                octaves,
                angle,
                frequency,
                turbulence,
                amplitude,
                hue,
            } => BoardEffect::Marble {
                octaves: octaves
                    .iter()
                    .map(|o| NoiseLattice {
                        spacing: o.spacing,
                        columns: o.columns,
                        rows: o.rows,
                        values: o.values.clone(),
                    })
                    .collect(),
                angle: *angle,
                frequency: *frequency,
                turbulence: *turbulence,
                amplitude: *amplitude,
                hue: *hue,
            },
        }
    }
}

#[derive(Deserialize)]
struct SquareSpec {
    size: u32,
    inset: u32,
}

#[derive(Deserialize)]
struct FixedEffectVector {
    name: String,
    effect: JsEffect,
    image: SquareSpec,
    offset: (f64, f64),
    result: ImageDigest,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SampledEffectVector {
    presentation_seed: String,
    background_seed: String,
    board: ImageDigest,
    piece: ImageDigest,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct RegrainVector {
    image_seed: String,
    width: u32,
    height: u32,
    seed: String,
    result: ImageDigest,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct RegrainSeedVector {
    seed: String,
    regrain_seed: String,
    next_after: Bits,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Style {
    light_angle: f64,
    light_bias: f64,
    desaturate: f64,
}

impl Style {
    fn to_style(&self) -> RecessStyle {
        RecessStyle {
            light_angle: self.light_angle,
            light_bias: self.light_bias,
            desaturate: self.desaturate,
        }
    }
}

#[derive(Deserialize)]
struct Layout {
    lookalikes: f64,
    clearance: f64,
    attempts: u32,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct StyledDecoyVector {
    background_seed: String,
    decoy_seed: String,
    target_count: f64,
    notch_size: u32,
    notch: Placement,
    edge_darkness: f64,
    body_brightness: f64,
    hole_darken: f64,
    shared_shape: bool,
    style: Option<Style>,
    layout: Option<Layout>,
    start: Option<StartCentre>,
    image: ImageDigest,
    next_after: Bits,
}

#[derive(Deserialize)]
struct StartCentre {
    cx: f64,
    cy: f64,
}

#[derive(Deserialize)]
struct StartPoint {
    x: f64,
    y: f64,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct StyledDecoyPieceVector {
    background_seed: String,
    shape_seed: String,
    size: u32,
    cx: f64,
    cy: f64,
    edge_darkness: f64,
    body_brightness: f64,
    hole_darken: f64,
    style: Style,
    image: ImageDigest,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct StyledCutVector {
    seed: String,
    width: u32,
    height: u32,
    size: u32,
    placement: Placement,
    hole_darken: f64,
    style: Style,
    background: ImageDigest,
    piece: ImageDigest,
    next_after: Bits,
}

#[derive(Deserialize)]
struct Start {
    x: f64,
    y: f64,
    board: ImageDigest,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct RenderV2Vector {
    background_seed: String,
    render_seed: String,
    geometry: Geometry,
    settings: Settings,
    placement: Placement,
    renderer_version: u8,
    background: ImageDigest,
    piece: ImageDigest,
    piece_size: u32,
    starts: Vec<Start>,
    mask: String,
    start: Option<StartPoint>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct PlacementVector {
    board_seed: String,
    board_width: u32,
    board_height: u32,
    piece_seed: String,
    piece_width: u32,
    piece_height: u32,
    centre_x: f64,
    centre_y: f64,
    board: ImageDigest,
    mask: String,
}

fn vectors() -> Vectors {
    serde_json::from_str(VECTORS).expect("vectors.json parses")
}

fn rgb_of(channels: &[f64; 3]) -> Rgb {
    Rgb {
        r: channels[0],
        g: channels[1],
        b: channels[2],
    }
}

fn check_rgb(actual: &Rgb, expected: &[Bits; 3], context: &str) {
    same(actual.r, &expected[0], context);
    same(actual.g, &expected[1], context);
    same(actual.b, &expected[2], context);
}

fn background_for(seed_hex: &str, width: u32, height: u32) -> RgbaImage {
    let mut prng = create_prng(&seed(seed_hex)).expect("seed");
    generate_background(&mut prng, width, height)
}

#[test]
fn equivalence_js_math() {
    let v = vectors().math;
    for (x, want) in &v.exp {
        same(jsmath::exp(f(x)), want, &format!("exp({x})"));
    }
    for (x, y, want) in &v.pow {
        same(jsmath::pow(f(x), f(y)), want, &format!("pow({x}, {y})"));
    }
    for (a, b, want) in &v.hypot {
        same(jsmath::hypot(f(a), f(b)), want, &format!("hypot({a}, {b})"));
    }
    for (x, want) in &v.round {
        same(jsmath::round(f(x)), want, &format!("round({x})"));
    }
}

#[test]
fn equivalence_prng() {
    let v = vectors();
    for vector in &v.prng {
        let mut raw = create_prng(&seed(&vector.seed)).expect("seed");
        let uint32: Vec<u32> = (0..vector.uint32.len()).map(|_| raw.next_u32()).collect();
        assert_eq!(uint32, vector.uint32, "seed {}", vector.seed);

        let mut prng = create_prng(&seed(&vector.seed)).expect("seed");
        for want in &vector.next {
            same(prng.next(), want, &vector.seed);
        }
        for draw in &vector.int {
            assert_eq!(
                prng.int(draw.min, draw.max),
                draw.value,
                "seed {}",
                vector.seed
            );
        }
        for draw in &vector.range {
            same(prng.range(draw.min, draw.max), &draw.value, &vector.seed);
        }
        for draw in &vector.pick {
            let items: Vec<usize> = (0..draw.length).collect();
            assert_eq!(*prng.pick(&items).expect("non-empty"), draw.index);
        }
    }
    for error in &v.prng_errors {
        let result = create_prng(&vec![0u8; error.seed_length]);
        let err = result.expect_err("short seed rejected");
        assert_eq!(
            err,
            PuzzleAssetsError::SeedTooShort {
                len: error.seed_length
            }
        );
        assert_eq!(err.to_string(), error.message);
    }
    let mut prng = create_prng(&[0u8; 16]).expect("seed");
    let empty: [u32; 0] = [];
    let err = prng.pick(&empty).expect_err("empty pick rejected");
    assert_eq!(err, PuzzleAssetsError::EmptyPick);
    assert_eq!(err.to_string(), v.pick_empty_error);
}

#[test]
fn equivalence_colour() {
    let v = vectors();
    for vector in &v.hsl_to_rgb {
        let context = format!("hsl({}, {}, {})", vector.h, vector.s, vector.l);
        check_rgb(
            &hsl_to_rgb(vector.h, vector.s, vector.l),
            &vector.rgb,
            &context,
        );
    }
    for vector in &v.contrast {
        let (a, b) = (rgb_of(&vector.a), rgb_of(&vector.b));
        let context = format!("{:?} vs {:?}", vector.a, vector.b);
        same(relative_luminance(&a), &vector.luminance_a, &context);
        same(contrast_ratio(&a, &b), &vector.contrast, &context);
        same(worst_case_contrast(&a, &b), &vector.worst_case, &context);
        for (vision, want) in VISION_TYPES.iter().zip(&vector.simulated_a) {
            check_rgb(&simulate_vision(&a, *vision), want, &context);
        }
    }
    for vector in &v.best_pair {
        let colours: Vec<Rgb> = vector
            .colours
            .iter()
            .map(|c| Rgb {
                r: f(&c[0]),
                g: f(&c[1]),
                b: f(&c[2]),
            })
            .collect();
        same(best_pair_contrast(&colours), &vector.best, "best pair");
    }
    for vector in &v.palettes {
        let mut prng = create_prng(&seed(&vector.seed)).expect("seed");
        let colours = draw_palette(&mut prng, vector.count);
        assert_eq!(colours.len(), vector.colours.len());
        for (colour, want) in colours.iter().zip(&vector.colours) {
            check_rgb(colour, want, &vector.seed);
        }
        same(prng.next(), &vector.next_after, &vector.seed);
    }
}

#[test]
fn equivalence_shapes() {
    let v = vectors();
    for (d, want) in &v.coverage {
        same(coverage_from_distance(f(d)), want, d);
    }
    for vector in &v.rim_geometry {
        let rim = piece_rim_geometry(vector.size);
        same(rim.plateau, &vector.plateau, "plateau");
        same(rim.width, &vector.width, "width");
    }
    for vector in &v.shapes {
        let mut prng = create_prng(&seed(&vector.seed)).expect("seed");
        let shape = create_notch_shape(&mut prng, vector.size);
        let mut grid = Vec::with_capacity((vector.size * vector.size * 8) as usize);
        for y in 0..vector.size {
            for x in 0..vector.size {
                grid.extend_from_slice(&shape.distance(f64::from(x), f64::from(y)).to_le_bytes());
            }
        }
        assert_eq!(
            hex::encode(Sha256::digest(&grid)),
            vector.grid_sha256,
            "shape {} size {}",
            vector.seed,
            vector.size
        );
        for sample in &vector.samples {
            same(shape.distance(sample.x, sample.y), &sample.d, &vector.seed);
        }
        same(prng.next(), &vector.next_after, &vector.seed);
    }
}

#[test]
fn equivalence_backgrounds() {
    for vector in &vectors().backgrounds {
        let mut prng = create_prng(&seed(&vector.seed)).expect("seed");
        let image = generate_background(&mut prng, vector.width, vector.height);
        let context = format!("{} {}x{}", vector.seed, vector.width, vector.height);
        check_image(&image, &vector.image, &context);
        same(prng.next(), &vector.next_after, &context);
    }
}

#[test]
fn equivalence_decoys() {
    let v = vectors();
    for vector in &v.decoys {
        let mut background = background_for(&vector.background_seed, vector.width, vector.height);
        let mut prng = create_prng(&seed(&vector.decoy_seed)).expect("seed");
        paint_decoys(
            &mut background,
            &mut prng,
            &DecoyOptions {
                target_count: vector.target_count,
                shape: None,
                notch_size: vector.notch_size,
                notch: vector.notch.to_placement(),
                edge_darkness: vector.edge_darkness,
                body_brightness: vector.body_brightness,
                hole_darken: vector.hole_darken,
                style: None,
                start: None,
                layout: None,
            },
        );
        check_image(&background, &vector.image, &vector.decoy_seed);
        same(prng.next(), &vector.next_after, &vector.decoy_seed);
    }
    for vector in &v.decoy_pieces {
        let mut background = background_for(&vector.background_seed, 300, 200);
        let mut prng = create_prng(&seed(&vector.decoy_seed)).expect("seed");
        let shape = create_notch_shape(&mut prng, vector.size);
        paint_decoy_piece(
            &mut background,
            &shape,
            vector.size,
            vector.cx,
            vector.cy,
            vector.edge_darkness,
            vector.body_brightness,
            vector.hole_darken,
            None,
        );
        check_image(&background, &vector.image, &vector.decoy_seed);
    }
}

#[test]
fn equivalence_cuts() {
    for vector in &vectors().cuts {
        let mut prng = create_prng(&seed(&vector.seed)).expect("seed");
        let mut background = generate_background(&mut prng, vector.width, vector.height);
        let shape = create_notch_shape(&mut prng, vector.size);
        let piece = cut_notch(
            &mut prng,
            &mut background,
            &shape,
            vector.size,
            &vector.placement.to_placement(),
            vector.hole_darken,
            None,
        );
        let context = format!("{} size {}", vector.seed, vector.size);
        check_image(&background, &vector.background, &context);
        check_image(&piece, &vector.piece, &context);
        same(prng.next(), &vector.next_after, &context);
    }
}

#[test]
fn equivalence_renders() {
    for vector in &vectors().renders {
        let geometry = vector.geometry.to_geometry();
        let settings = vector.settings.to_settings();
        let background = background_for(&vector.background_seed, geometry.width, geometry.height);
        let rendered = render_puzzle_to_rgba(
            background,
            &vector.placement.to_placement(),
            &geometry,
            &settings,
            Some(seed(&vector.render_seed)),
            PuzzleRendererVersion::V1,
            None,
        )
        .expect("render");
        let context = format!("{} / {}", vector.background_seed, vector.render_seed);
        check_image(&rendered.background, &vector.background, &context);
        check_image(&rendered.piece, &vector.piece, &context);
        assert_eq!(rendered.piece_size, vector.piece_size, "{context}");
        assert_eq!(rendered.seed, seed(&vector.render_seed));
    }
}

fn check_unary(cases: &[(Bits, Bits)], function: fn(f64) -> f64, name: &str) {
    for (x, want) in cases {
        let x = f(x);
        let got = function(x);
        let want = f(want);
        assert!(
            got.to_bits() == want.to_bits() || (got.is_nan() && want.is_nan()),
            "{name}({x:e}) = {got:e}, want {want:e}"
        );
    }
}

#[test]
fn equivalence_trigonometry() {
    let v = vectors();
    check_unary(&v.trig.sin, jsmath::sin, "sin");
    check_unary(&v.trig.cos, jsmath::cos, "cos");
    check_unary(&v.trig.tan, jsmath::tan, "tan");
    for (y, x, want) in &v.trig.atan2 {
        let (y, x) = (f(y), f(x));
        let got = jsmath::atan2(y, x);
        let want = f(want);
        assert!(
            got.to_bits() == want.to_bits() || (got.is_nan() && want.is_nan()),
            "atan2({y:e}, {x:e}) = {got:e}, want {want:e}"
        );
    }
}

fn bits_of(value: f64) -> String {
    format!("{:016x}", value.to_bits())
}

#[test]
fn equivalence_presentations() {
    for vector in &vectors().presentations {
        let mut prng = create_prng(&seed(&vector.seed)).expect("seed");
        let presentation = sample_presentation(&mut prng, vector.width, vector.height);
        let context = format!("{} {}x{}", vector.seed, vector.width, vector.height);
        same(presentation.recess.light_angle, &vector.recess[0], &context);
        same(presentation.recess.light_bias, &vector.recess[1], &context);
        same(presentation.recess.desaturate, &vector.recess[2], &context);
        let kinds: Vec<&str> = presentation
            .effects
            .iter()
            .map(|e| e.kind().name())
            .collect();
        assert_eq!(kinds, vector.kinds, "{context}");
        let numbers: String = presentation
            .effects
            .iter()
            .flat_map(effect_numbers)
            .map(bits_of)
            .collect();
        assert_eq!(
            hex::encode(Sha256::digest(numbers.as_bytes())),
            vector.numbers_sha256,
            "{context}"
        );
        same(
            presentation.piece_offset.x,
            &vector.piece_offset[0],
            &context,
        );
        same(
            presentation.piece_offset.y,
            &vector.piece_offset[1],
            &context,
        );
        same(prng.next(), &vector.next_after, &context);
    }
}

#[test]
fn equivalence_recess_shading() {
    let v = vectors();
    for vector in &v.recess_shadows {
        let i: Vec<f64> = vector.inputs.iter().map(|b| f(b)).collect();
        let style = RecessStyle {
            light_angle: i[5],
            light_bias: i[6],
            desaturate: i[7],
        };
        same(
            recess_shadow(i[0], i[1], i[2], i[3], i[4], &style),
            &vector.value,
            "recessShadow",
        );
    }
    for vector in &v.towards_grey {
        let i: Vec<f64> = vector.inputs.iter().map(|b| f(b)).collect();
        let [r, g, b] = towards_grey(i[0], i[1], i[2], i[3]);
        same(r, &vector.value[0], "towardsGrey r");
        same(g, &vector.value[1], "towardsGrey g");
        same(b, &vector.value[2], "towardsGrey b");
    }
}

/// `solidSquare` in generate.ts: a patterned square, opaque inside `inset`
/// and partly transparent outside it.
fn patterned_square(size: u32, inset: u32) -> RgbaImage {
    let mut data = vec![0u8; (size * size * 4) as usize];
    for y in 0..size {
        for x in 0..size {
            let i = ((y * size + x) * 4) as usize;
            data[i] = ((x * 37 + y * 11) % 256) as u8;
            data[i + 1] = ((x * 5 + y * 53 + 90) % 256) as u8;
            data[i + 2] = ((x * y + 200) % 256) as u8;
            let inside = x >= inset && x + inset < size && y >= inset && y + inset < size;
            data[i + 3] = if inside {
                255
            } else if (x + y) % 3 == 0 {
                0
            } else {
                128
            };
        }
    }
    RgbaImage {
        data,
        width: size,
        height: size,
    }
}

#[test]
fn equivalence_fixed_effects() {
    let v = vectors();
    let named: Vec<BoardEffect> = v
        .fixed_effects
        .iter()
        .filter(|vector| {
            vector.name != "all" && vector.image.size == 20 && vector.offset == (0.0, 0.0)
        })
        .map(|vector| vector.effect.to_effect())
        .collect();
    for vector in &v.fixed_effects {
        let mut image = patterned_square(vector.image.size, vector.image.inset);
        let effects = if vector.name == "all" {
            named.clone()
        } else {
            vec![vector.effect.to_effect()]
        };
        apply_effects(&mut image, &effects, vector.offset.0, vector.offset.1);
        let context = format!(
            "{} on {} at {:?}",
            vector.name, vector.image.size, vector.offset
        );
        check_image(&image, &vector.result, &context);
    }
}

#[test]
fn equivalence_sampled_effects() {
    for vector in &vectors().sampled_effects {
        let mut prng = create_prng(&seed(&vector.presentation_seed)).expect("seed");
        let presentation = sample_presentation(&mut prng, 300, 200);
        let mut board = background_for(&vector.background_seed, 300, 200);
        apply_effects(&mut board, &presentation.effects, 0.0, 0.0);
        let mut piece = patterned_square(44, 6);
        apply_effects(
            &mut piece,
            &presentation.effects,
            presentation.piece_offset.x,
            presentation.piece_offset.y,
        );
        check_image(&board, &vector.board, &vector.presentation_seed);
        check_image(&piece, &vector.piece, &vector.presentation_seed);
    }
}

/// `randomImage` in generate.ts.
fn random_image(seed_hex: &str, width: u32, height: u32) -> RgbaImage {
    let mut prng = create_prng(&seed(seed_hex)).expect("seed");
    let data = (0..width as usize * height as usize * 4)
        .map(|i| {
            if i % 4 == 3 {
                prng.int(0, 255) as u8
            } else {
                (prng.next() * 256.0).floor() as u8
            }
        })
        .collect();
    RgbaImage {
        data,
        width,
        height,
    }
}

#[test]
fn equivalence_regrain() {
    let v = vectors();
    for vector in &v.regrains {
        let mut image = random_image(&vector.image_seed, vector.width, vector.height);
        regrain(&mut image, &seed(&vector.seed)).expect("seed");
        check_image(&image, &vector.result, &vector.seed);
    }
    for vector in &v.regrain_seeds {
        let mut prng = create_prng(&seed(&vector.seed)).expect("seed");
        assert_eq!(
            hex::encode(draw_regrain_seed(&mut prng)),
            vector.regrain_seed,
            "{}",
            vector.seed
        );
        same(prng.next(), &vector.next_after, &vector.seed);
    }
}

#[test]
fn equivalence_styled_decoys() {
    let v = vectors();
    for vector in &v.styled_decoys {
        let mut background = background_for(&vector.background_seed, 300, 200);
        let mut prng = create_prng(&seed(&vector.decoy_seed)).expect("seed");
        let shape = vector
            .shared_shape
            .then(|| create_notch_shape(&mut prng, vector.notch_size));
        let style = vector.style.as_ref().map(Style::to_style);
        paint_decoys(
            &mut background,
            &mut prng,
            &DecoyOptions {
                target_count: vector.target_count,
                shape: shape.as_ref(),
                notch_size: vector.notch_size,
                notch: vector.notch.to_placement(),
                edge_darkness: vector.edge_darkness,
                body_brightness: vector.body_brightness,
                hole_darken: vector.hole_darken,
                style: style.as_ref(),
                start: vector.start.as_ref().map(|start| Centre { cx: start.cx, cy: start.cy }),
                layout: vector.layout.as_ref().map(|l| DecoyLayout {
                    lookalikes: l.lookalikes,
                    clearance: l.clearance,
                    attempts: l.attempts,
                }),
            },
        );
        check_image(&background, &vector.image, &vector.decoy_seed);
        same(prng.next(), &vector.next_after, &vector.decoy_seed);
    }
    for vector in &v.styled_decoy_pieces {
        let mut background = background_for(&vector.background_seed, 300, 200);
        let shape = create_notch_shape(
            &mut create_prng(&seed(&vector.shape_seed)).expect("seed"),
            vector.size,
        );
        paint_decoy_piece(
            &mut background,
            &shape,
            vector.size,
            vector.cx,
            vector.cy,
            vector.edge_darkness,
            vector.body_brightness,
            vector.hole_darken,
            Some(&vector.style.to_style()),
        );
        check_image(&background, &vector.image, &vector.shape_seed);
    }
}

#[test]
fn equivalence_styled_cuts() {
    for vector in &vectors().styled_cuts {
        let mut prng = create_prng(&seed(&vector.seed)).expect("seed");
        let mut background = generate_background(&mut prng, vector.width, vector.height);
        let shape = create_notch_shape(&mut prng, vector.size);
        let piece = cut_notch(
            &mut prng,
            &mut background,
            &shape,
            vector.size,
            &vector.placement.to_placement(),
            vector.hole_darken,
            Some(&vector.style.to_style()),
        );
        let context = format!("{} size {}", vector.seed, vector.size);
        check_image(&background, &vector.background, &context);
        check_image(&piece, &vector.piece, &context);
        same(prng.next(), &vector.next_after, &context);
    }
}

#[test]
fn equivalence_renderer_defaults() {
    let v = vectors();
    assert_eq!(PUZZLE_RENDERER_VERSION.number(), v.renderer_version);
    assert_eq!(DEFAULT_RENDER_SETTINGS, v.default_settings.to_settings());
}

#[test]
fn equivalence_renders_v2() {
    for vector in &vectors().renders_v2 {
        let geometry = vector.geometry.to_geometry();
        let background = background_for(&vector.background_seed, geometry.width, geometry.height);
        let version = PuzzleRendererVersion::from_number(vector.renderer_version).expect("version");
        let rendered = render_puzzle_to_rgba(
            background,
            &vector.placement.to_placement(),
            &geometry,
            &vector.settings.to_settings(),
            Some(seed(&vector.render_seed)),
            version,
            vector.start.as_ref().map(|start| Point { x: start.x, y: start.y }),
        )
        .expect("render");
        let context = format!(
            "{} / {} v{}",
            vector.background_seed, vector.render_seed, vector.renderer_version
        );
        check_image(&rendered.background, &vector.background, &context);
        check_image(&rendered.piece, &vector.piece, &context);
        assert_eq!(rendered.piece_size, vector.piece_size, "{context}");
        assert_eq!(
            hex::encode(Sha256::digest(piece_mask(&rendered.piece))),
            vector.mask,
            "{context}"
        );
        for start in &vector.starts {
            let mut board = rendered.background.clone();
            place_piece(&mut board, &rendered.piece, start.x, start.y);
            check_image(
                &board,
                &start.board,
                &format!("{context} start {} {}", start.x, start.y),
            );
        }
    }
}

#[test]
fn equivalence_placements() {
    for vector in &vectors().placements {
        let mut board = random_image(&vector.board_seed, vector.board_width, vector.board_height);
        let piece = random_image(&vector.piece_seed, vector.piece_width, vector.piece_height);
        place_piece(&mut board, &piece, vector.centre_x, vector.centre_y);
        let context = format!(
            "{} at {} {}",
            vector.board_seed, vector.centre_x, vector.centre_y
        );
        check_image(&board, &vector.board, &context);
        assert_eq!(
            hex::encode(Sha256::digest(piece_mask(&piece))),
            vector.mask,
            "{context}"
        );
    }
}
