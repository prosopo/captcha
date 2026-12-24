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

//! tasks/puzzle: the render-settings layering and piece size of puzzleRenderer.ts, the
//! stratified sampler (stratifiedSampler.ts) and the pre-generated background buffer
//! (backgroundBuffer.ts with nativeBackground.ts), and getFrictionlessCaptchaChallenge's
//! `isPuzzleImageSwitchAvailable`, `renderPuzzleImages` over the process's buffer and
//! piece-size sampler, and puzzleDifficulty.ts's `samplePuzzleDifficulty`.

use prosopo_captcha_severity::{clamp_difficulty_level, PuzzleDifficultyBand, MAX_HOLE_DARKEN, MIN_DECOY_HOLE_DARKEN_MARGIN, PUZZLE_DIFFICULTY_LEVELS};
use prosopo_puzzle_assets::{
    create_background, render_puzzle, render_puzzle_board, to_data_uri, NotchPlacement, Point, PuzzleGeometry, PuzzleRenderSettings, RenderedPuzzle, RenderedPuzzleBoard, RgbaImage, DEFAULT_GEOMETRY,
    DEFAULT_RENDER_SETTINGS,
};
use std::sync::OnceLock;
use prosopo_types::settings::{is_puzzle_image_switch_enabled, AllowedTypes, resolve_allowed_captcha_types, PUZZLE_PIECE_SCALE_MAX_DEFAULT, PUZZLE_PIECE_SCALE_MIN_DEFAULT};
use rand_core::{OsRng, RngCore};
use serde_json::{json, Map, Value};
use std::sync::{Arc, Mutex, Weak};
use std::time::Duration;

/// A field of an override that is there, as `override.field !== undefined` reads it.
fn defined(over: &Value, key: &str) -> Option<f64> {
    over.get(key).and_then(Value::as_f64)
}

/// `resolvePuzzleRenderSettings`: each override layered onto the asset defaults, then the
/// decoys' hole kept at least `MIN_DECOY_HOLE_DARKEN_MARGIN` lighter than the real one.
pub fn resolve_puzzle_render_settings(overrides: &[Option<&Value>]) -> PuzzleRenderSettings {
    let mut resolved: PuzzleRenderSettings = DEFAULT_RENDER_SETTINGS;
    for over in overrides.iter().flatten() {
        resolved.decoy_count = defined(over, "decoyCount").unwrap_or(resolved.decoy_count);
        resolved.decoy_edge_darkness = defined(over, "decoyEdgeDarkness").unwrap_or(resolved.decoy_edge_darkness);
        resolved.decoy_body_brightness = defined(over, "decoyBodyBrightness").unwrap_or(resolved.decoy_body_brightness);
        resolved.hole_darken = defined(over, "holeDarken").unwrap_or(resolved.hole_darken);
        resolved.decoy_hole_darken = defined(over, "decoyHoleDarken").unwrap_or(resolved.decoy_hole_darken);
        resolved.lookalike_decoys = defined(over, "lookalikeDecoys").or(resolved.lookalike_decoys);
    }
    // A real cut too close to 1 is lowered rather than letting the decoys' meet it at 1.
    if resolved.hole_darken > MAX_HOLE_DARKEN {
        resolved.hole_darken = MAX_HOLE_DARKEN;
    }
    let floor: f64 = resolved.hole_darken + MIN_DECOY_HOLE_DARKEN_MARGIN;
    if resolved.decoy_hole_darken < floor {
        resolved.decoy_hole_darken = floor;
    }
    resolved
}

/// `resolveEscalatedPuzzleRenderSettings`: [`resolve_puzzle_render_settings`], except that the
/// decoy counts are the largest any source asked for, so an escalation never serves fewer
/// decoys than the site or its traffic policy already does.
pub fn resolve_escalated_puzzle_render_settings(overrides: &[Option<&Value>]) -> PuzzleRenderSettings {
    let resolved: PuzzleRenderSettings = resolve_puzzle_render_settings(overrides);
    let most = |key: &str| -> Option<f64> { overrides.iter().flatten().filter_map(|over| defined(over, key)).reduce(f64::max) };
    PuzzleRenderSettings {
        decoy_count: most("decoyCount").unwrap_or(resolved.decoy_count),
        lookalike_decoys: most("lookalikeDecoys").or(resolved.lookalike_decoys),
        ..resolved
    }
}

/// `tightestPuzzleTolerance`: the smallest tolerance any source asked for.
pub fn tightest_puzzle_tolerance(tolerances: &[Option<f64>]) -> Option<f64> {
    tolerances.iter().flatten().copied().reduce(f64::min)
}

/// A piece-scale range: the fraction of the frame's width a piece spans.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct ScaleRange {
    pub min: f64,
    pub max: f64,
}

/// `resolvePuzzlePieceScaleRange`: the overrides' `pieceScale` bounds over the defaults, `min`
/// pulled down to `max` should an override invert them.
pub fn resolve_puzzle_piece_scale_range(overrides: &[Option<&Value>]) -> ScaleRange {
    let mut range: ScaleRange = ScaleRange { min: PUZZLE_PIECE_SCALE_MIN_DEFAULT, max: PUZZLE_PIECE_SCALE_MAX_DEFAULT };
    for over in overrides.iter().flatten() {
        let Some(scale) = over.get("pieceScale") else {
            continue;
        };
        range.min = defined(scale, "min").unwrap_or(range.min);
        range.max = defined(scale, "max").unwrap_or(range.max);
    }
    if range.min > range.max {
        range.min = range.max;
    }
    range
}

/// `resolveSiteAllowedCaptchaTypes`: the types a site may be served, its own
/// `frictionlessTypes` counting only on a frictionless site.
pub fn resolve_site_allowed_captcha_types(settings: Option<&Value>) -> AllowedTypes {
    let get = |key: &str| settings.and_then(|settings| settings.get(key));
    let mut site: Map<String, Value> = Map::new();
    if let Some(flags) = get("captchaTypeFeatureFlags") {
        site.insert("captchaTypeFeatureFlags".to_string(), flags.clone());
    }
    let captcha_type: Option<&str> = get("captchaType").and_then(Value::as_str).filter(|kind| !kind.is_empty());
    if captcha_type.is_none_or(|kind| kind == "frictionless") {
        if let Some(types) = get("frictionlessTypes") {
            site.insert("frictionlessTypes".to_string(), types.clone());
        }
    }
    resolve_allowed_captcha_types(Some(&Value::Object(site)))
}

/// `isPuzzleImageSwitchAvailable`: the widget flag is on and the site may be served image
/// challenges.
pub fn is_puzzle_image_switch_available(settings: Option<&Value>) -> bool {
    is_puzzle_image_switch_enabled(settings.and_then(|settings| settings.get("widgetFeatureFlags")))
        && resolve_site_allowed_captcha_types(settings).image
}

/// The randomness the stratified sampler draws: a uniform float from six random bytes, and a
/// uniform integer below a bound (`crypto.randomInt`).
pub trait SamplerRandom: Send + Sync {
    fn unit_float(&self) -> f64;
    fn below(&self, bound: u32) -> u32;
}

/// `crypto.randomBytes` and `crypto.randomInt`.
pub struct OsSamplerRandom;

impl SamplerRandom for OsSamplerRandom {
    fn unit_float(&self) -> f64 {
        let mut bytes: [u8; 8] = [0; 8];
        OsRng.fill_bytes(&mut bytes[2..]);
        u64::from_be_bytes(bytes) as f64 / (1u64 << 48) as f64
    }

    fn below(&self, bound: u32) -> u32 {
        loop {
            let mut bytes: [u8; 4] = [0; 4];
            OsRng.fill_bytes(&mut bytes);
            let drawn: u32 = u32::from_be_bytes(bytes);
            let limit: u32 = u32::MAX - u32::MAX % bound;
            if drawn < limit {
                return drawn % bound;
            }
        }
    }
}

pub const STRATIFIED_BUCKETS: usize = 8;

struct SamplerState {
    order: Vec<usize>,
    cursor: usize,
}

/// `createStratifiedSampler`: every run of `buckets` draws visits each bucket once, alternating
/// the low and high halves, so even a short burst spreads across the range.
pub struct StratifiedSampler {
    buckets: usize,
    state: Mutex<SamplerState>,
    random: Arc<dyn SamplerRandom>,
}

impl StratifiedSampler {
    pub fn new(buckets: usize, random: Arc<dyn SamplerRandom>) -> StratifiedSampler {
        let buckets: usize = if buckets > 0 && buckets.is_multiple_of(2) { buckets } else { STRATIFIED_BUCKETS };
        StratifiedSampler { buckets, state: Mutex::new(SamplerState { order: Vec::new(), cursor: 0 }), random }
    }

    fn shuffled(&self, mut items: Vec<usize>) -> Vec<usize> {
        for i in (1..items.len()).rev() {
            let j: usize = self.random.below(i as u32 + 1) as usize;
            items.swap(i, j);
        }
        items
    }

    fn build_order(&self) -> Vec<usize> {
        let half: usize = self.buckets >> 1;
        let low: Vec<usize> = self.shuffled((0..half).collect());
        let high: Vec<usize> = self.shuffled((half..self.buckets).collect());
        let (first, second) = if self.random.below(2) == 0 { (low, high) } else { (high, low) };
        first.into_iter().zip(second).flat_map(|(a, b)| [a, b]).collect()
    }

    /// `sample(min, max)`: `min` itself unless `max > min`.
    pub fn sample(&self, min: f64, max: f64) -> f64 {
        if max.partial_cmp(&min) != Some(std::cmp::Ordering::Greater) {
            return min;
        }
        let mut state = self.state.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
        if state.cursor >= state.order.len() {
            state.order = self.build_order();
            state.cursor = 0;
        }
        let bucket: usize = state.order[state.cursor];
        state.cursor += 1;
        drop(state);
        let u: f64 = (bucket as f64 + self.random.unit_float()) / self.buckets as f64;
        min + u * (max - min)
    }
}

impl StratifiedSampler {
    /// `sampleInt`: a draw rounded as `Math.round` rounds.
    pub fn sample_int(&self, min: f64, max: f64) -> f64 {
        prosopo_types::js_math_round(self.sample(min, max))
    }
}

/// `SampledPuzzleDifficulty`: a level's bands drawn to one concrete puzzle.
#[derive(Debug, Clone, PartialEq)]
pub struct SampledPuzzleDifficulty {
    pub level: f64,
    pub tolerance: f64,
    pub decoy_count: f64,
    pub decoy_edge_darkness: f64,
    pub decoy_hole_darken: f64,
    pub lookalike_decoys: f64,
    pub piece_scale: ScaleRange,
}

impl SampledPuzzleDifficulty {
    /// The `puzzle` settings, as a session stores them.
    pub fn puzzle_settings(&self) -> Value {
        json!({
            "decoyCount": self.decoy_count,
            "decoyEdgeDarkness": self.decoy_edge_darkness,
            "decoyHoleDarken": self.decoy_hole_darken,
            "lookalikeDecoys": self.lookalike_decoys,
            "pieceScale": { "min": self.piece_scale.min, "max": self.piece_scale.max },
        })
    }
}

/// puzzleDifficulty.ts's samplers, one per knob: a shared cursor would move the knobs in
/// lockstep and give away the level from one observed value.
pub struct PuzzleDifficultySamplers {
    tolerance: StratifiedSampler,
    decoy_count: StratifiedSampler,
    decoy_hole_darken: StratifiedSampler,
    decoy_edge_darkness: StratifiedSampler,
    lookalike_decoys: StratifiedSampler,
}

impl PuzzleDifficultySamplers {
    pub fn new(random: Arc<dyn SamplerRandom>) -> PuzzleDifficultySamplers {
        let sampler = || StratifiedSampler::new(STRATIFIED_BUCKETS, random.clone());
        PuzzleDifficultySamplers {
            tolerance: sampler(),
            decoy_count: sampler(),
            decoy_hole_darken: sampler(),
            decoy_edge_darkness: sampler(),
            lookalike_decoys: sampler(),
        }
    }

    /// `samplePuzzleDifficulty`: a concrete puzzle from `level`'s bands, the level clamped to
    /// `max_level` (`MAX_AUTO_ESCALATION_LEVEL` when absent). The decoys' hole is clamped after
    /// the draw, so no band can put it within `MIN_DECOY_HOLE_DARKEN_MARGIN` of the real cut.
    pub fn sample(&self, level: f64, hole_darken: f64, max_level: Option<f64>) -> SampledPuzzleDifficulty {
        let index: f64 = clamp_difficulty_level(level, max_level);
        let band: &PuzzleDifficultyBand = &PUZZLE_DIFFICULTY_LEVELS[index as usize];
        let floor: f64 = hole_darken + MIN_DECOY_HOLE_DARKEN_MARGIN;
        let decoy_hole_darken: f64 = self.decoy_hole_darken.sample(band.decoy_hole_darken.min, band.decoy_hole_darken.max);
        SampledPuzzleDifficulty {
            level: index,
            tolerance: self.tolerance.sample_int(band.tolerance.min, band.tolerance.max),
            decoy_count: self.decoy_count.sample_int(band.decoy_count.min, band.decoy_count.max),
            decoy_edge_darkness: self.decoy_edge_darkness.sample_int(band.decoy_edge_darkness.min, band.decoy_edge_darkness.max),
            decoy_hole_darken: floor.max(decoy_hole_darken).min(1.0),
            lookalike_decoys: self.lookalike_decoys.sample_int(band.lookalike_decoys.min, band.lookalike_decoys.max),
            piece_scale: ScaleRange { min: band.piece_scale.min, max: band.piece_scale.max },
        }
    }
}

/// `MAX_DECOY_COVERAGE`: how much of the background the decoys may cover between them, as a
/// multiple of its area.
pub const MAX_DECOY_COVERAGE: f64 = 1.2;

/// `MAX_DECOY_COVERAGE_TOUCH`: lower, as easing for touch raises the piece scale without
/// lowering the count.
pub const MAX_DECOY_COVERAGE_TOUCH: f64 = 0.85;

/// `MIN_DECOY_COUNT`: never trimmed below the lowest count any band asks for.
pub const MIN_DECOY_COUNT: f64 = 2.0;

/// `capDecoyCountForCoverage`: the count trimmed so decoys of the drawn piece size cover at
/// most `max_coverage` of the background; degenerate geometry trims nothing.
pub fn cap_decoy_count_for_coverage(decoy_count: f64, piece_size_px: f64, background_width: f64, background_height: f64, max_coverage: f64) -> f64 {
    let background_area: f64 = background_width * background_height;
    if piece_size_px <= 0.0 || background_area <= 0.0 {
        return decoy_count;
    }
    let per_decoy_coverage: f64 = piece_size_px * piece_size_px / background_area;
    if per_decoy_coverage <= 0.0 {
        return decoy_count;
    }
    let allowed: f64 = (max_coverage / per_decoy_coverage).floor();
    decoy_count.min(MIN_DECOY_COUNT.max(allowed))
}

/// `samplePuzzlePieceSize`: a piece size in whole pixels, at least one.
pub fn sample_puzzle_piece_size(sampler: &StratifiedSampler, range: ScaleRange) -> u32 {
    let scale: f64 = sampler.sample(range.min, range.max);
    let size: f64 = (f64::from(DEFAULT_GEOMETRY.width) * scale + 0.5).floor();
    size.max(1.0) as u32
}

/// `SeededBackground`.
#[derive(Debug, Clone)]
pub struct SeededBackground {
    pub image: RgbaImage,
    pub seed: Vec<u8>,
}

/// Draws a background seed, as `createSeed` does.
pub type BackgroundSeeds = Arc<dyn Fn() -> Vec<u8> + Send + Sync>;

pub const DEFAULT_CAPACITY: usize = 16;
pub const DEFAULT_REFILL_INTERVAL_MS: u64 = 250;
pub const DEFAULT_REFILL_BATCH: usize = 4;

/// `PuzzleBufferOptions`.
#[derive(Clone, Copy, Debug)]
pub struct PuzzleBufferOptions {
    pub capacity: usize,
    pub refill_interval_ms: u64,
    pub refill_batch: usize,
    pub geometry: PuzzleGeometry,
}

impl Default for PuzzleBufferOptions {
    fn default() -> Self {
        Self { capacity: DEFAULT_CAPACITY, refill_interval_ms: DEFAULT_REFILL_INTERVAL_MS, refill_batch: DEFAULT_REFILL_BATCH, geometry: DEFAULT_GEOMETRY }
    }
}

/// `createPuzzleBackgroundBuffer`: backgrounds made ahead, each served once.
pub struct PuzzleBackgroundBuffer {
    ready: Mutex<Vec<SeededBackground>>,
    starved: Mutex<usize>,
    options: PuzzleBufferOptions,
    seeds: BackgroundSeeds,
    timer: Mutex<Option<tokio::task::JoinHandle<()>>>,
}

impl PuzzleBackgroundBuffer {
    pub fn create(options: PuzzleBufferOptions, seeds: BackgroundSeeds) -> Result<Arc<PuzzleBackgroundBuffer>, String> {
        let buffer: Arc<PuzzleBackgroundBuffer> = Arc::new(PuzzleBackgroundBuffer {
            ready: Mutex::new(Vec::new()),
            starved: Mutex::new(0),
            options,
            seeds,
            timer: Mutex::new(None),
        });
        buffer.top_up(options.capacity)?;
        if let Ok(runtime) = tokio::runtime::Handle::try_current() {
            let weak: Weak<PuzzleBackgroundBuffer> = Arc::downgrade(&buffer);
            let interval: Duration = Duration::from_millis(options.refill_interval_ms.max(1));
            let handle = runtime.spawn(async move {
                let mut ticks = tokio::time::interval_at(tokio::time::Instant::now() + interval, interval);
                loop {
                    ticks.tick().await;
                    let Some(buffer) = weak.upgrade() else {
                        return;
                    };
                    let _ = tokio::task::spawn_blocking(move || buffer.top_up(buffer.options.refill_batch)).await;
                }
            });
            *buffer.timer.lock().unwrap_or_else(|poisoned| poisoned.into_inner()) = Some(handle);
        }
        Ok(buffer)
    }

    /// `createBackgroundNative`.
    fn make(&self) -> Result<SeededBackground, String> {
        let seed: Vec<u8> = (self.seeds)();
        let image: RgbaImage = create_background(&self.options.geometry, &seed).map_err(|error| error.to_string())?;
        Ok(SeededBackground { image, seed })
    }

    fn top_up(&self, limit: usize) -> Result<(), String> {
        for _ in 0..limit {
            if self.depth() >= self.options.capacity {
                break;
            }
            let background: SeededBackground = self.make()?;
            self.ready.lock().unwrap_or_else(|poisoned| poisoned.into_inner()).push(background);
        }
        Ok(())
    }

    /// `take`: the most recently made background, or one made now (counted) when none is ready.
    pub fn take(&self) -> Result<SeededBackground, String> {
        if let Some(background) = self.ready.lock().unwrap_or_else(|poisoned| poisoned.into_inner()).pop() {
            return Ok(background);
        }
        *self.starved.lock().unwrap_or_else(|poisoned| poisoned.into_inner()) += 1;
        self.make()
    }

    pub fn depth(&self) -> usize {
        self.ready.lock().unwrap_or_else(|poisoned| poisoned.into_inner()).len()
    }

    pub fn starvations(&self) -> usize {
        *self.starved.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    pub fn stop(&self) {
        if let Some(handle) = self.timer.lock().unwrap_or_else(|poisoned| poisoned.into_inner()).take() {
            handle.abort();
        }
    }
}

impl Drop for PuzzleBackgroundBuffer {
    fn drop(&mut self) {
        self.stop();
    }
}

/// `RenderedPuzzleImages`: both halves as data URIs, and the seeds that reproduce them.
pub struct RenderedPuzzleImages {
    pub background: String,
    pub piece: String,
    pub piece_size: u32,
    pub background_seed: String,
    pub render_seed: String,
    /// The renderer that drew it, which a replay must use again.
    pub renderer_version: u8,
}

/// The process-wide puzzle state of puzzleRenderer.ts and backgroundBuffer.ts: the background
/// buffer, made on first use, and the piece-size sampler's cursor.
pub struct PuzzleAssets {
    buffer: OnceLock<Arc<PuzzleBackgroundBuffer>>,
    piece_sizes: StratifiedSampler,
    pub difficulty: PuzzleDifficultySamplers,
}

impl Default for PuzzleAssets {
    fn default() -> Self {
        PuzzleAssets {
            buffer: OnceLock::new(),
            piece_sizes: StratifiedSampler::new(STRATIFIED_BUCKETS, Arc::new(OsSamplerRandom)),
            difficulty: PuzzleDifficultySamplers::new(Arc::new(OsSamplerRandom)),
        }
    }
}

impl PuzzleAssets {
    /// `getPuzzleBackgroundBuffer() ?? initPuzzleBackgroundBuffer()`.
    pub fn buffer(&self) -> Result<Arc<PuzzleBackgroundBuffer>, String> {
        if let Some(buffer) = self.buffer.get() {
            return Ok(buffer.clone());
        }
        let buffer: Arc<PuzzleBackgroundBuffer> = PuzzleBackgroundBuffer::create(PuzzleBufferOptions::default(), Arc::new(prosopo_puzzle_assets::create_seed))?;
        Ok(self.buffer.get_or_init(|| buffer).clone())
    }

    /// `samplePuzzlePieceSize`.
    pub fn sample_piece_size(&self, range: ScaleRange) -> u32 {
        sample_puzzle_piece_size(&self.piece_sizes, range)
    }
}

/// `renderPuzzleImages`: a background from the buffer, cut at `placement`, the piece
/// `piece_size` across or the geometry's default.
/// `start` is where the widget will draw the piece.
pub fn render_puzzle_images(buffer: &PuzzleBackgroundBuffer, placement: NotchPlacement, start: Point, settings: &PuzzleRenderSettings, piece_size: Option<u32>) -> Result<RenderedPuzzleImages, String> {
    let background: SeededBackground = buffer.take()?;
    let geometry: PuzzleGeometry = PuzzleGeometry { piece_size: piece_size.or(DEFAULT_GEOMETRY.piece_size), ..DEFAULT_GEOMETRY };
    let rendered: RenderedPuzzle = render_puzzle(background.image, &placement, &geometry, settings, None, prosopo_puzzle_assets::PUZZLE_RENDERER_VERSION, Some(start)).map_err(|error| error.to_string())?;
    Ok(RenderedPuzzleImages {
        background: to_data_uri(&rendered.background),
        piece: to_data_uri(&rendered.piece),
        piece_size: rendered.piece_size,
        background_seed: hex::encode(&background.seed),
        render_seed: hex::encode(&rendered.seed),
        renderer_version: rendered.renderer_version.number(),
    })
}

/// `RenderedPuzzleBoardImages`: the board with the piece drawn at its start, as a data URI,
/// and the piece's alpha mask, one byte per pixel.
pub struct RenderedPuzzleBoardImages {
    pub background: String,
    pub mask: Vec<u8>,
    pub piece_size: u32,
    pub background_seed: String,
    pub render_seed: String,
    pub renderer_version: u8,
}

/// `renderPuzzleBoardImages`: a background from the buffer, cut at `placement`, the piece drawn
/// back onto it centred on `start`.
pub fn render_puzzle_board_images(
    buffer: &PuzzleBackgroundBuffer,
    placement: NotchPlacement,
    start: Point,
    settings: &PuzzleRenderSettings,
    piece_size: Option<u32>,
) -> Result<RenderedPuzzleBoardImages, String> {
    let background: SeededBackground = buffer.take()?;
    let geometry: PuzzleGeometry = PuzzleGeometry { piece_size: piece_size.or(DEFAULT_GEOMETRY.piece_size), ..DEFAULT_GEOMETRY };
    let rendered: RenderedPuzzleBoard =
        render_puzzle_board(background.image, &placement, start, &geometry, settings, None, prosopo_puzzle_assets::PUZZLE_RENDERER_VERSION).map_err(|error| error.to_string())?;
    Ok(RenderedPuzzleBoardImages {
        background: to_data_uri(&rendered.board),
        mask: rendered.mask,
        piece_size: rendered.piece_size,
        background_seed: hex::encode(&background.seed),
        render_seed: hex::encode(&rendered.seed),
        renderer_version: rendered.renderer_version.number(),
    })
}

/// The render settings as the challenge record stores them, in the order the TS writes them.
pub fn stored_render_settings(settings: &PuzzleRenderSettings) -> Value {
    let mut stored: Value = json!({
        "decoyCount": settings.decoy_count,
        "decoyEdgeDarkness": settings.decoy_edge_darkness,
        "decoyBodyBrightness": settings.decoy_body_brightness,
        "holeDarken": settings.hole_darken,
        "decoyHoleDarken": settings.decoy_hole_darken,
    });
    if let (Some(object), Some(lookalikes)) = (stored.as_object_mut(), settings.lookalike_decoys) {
        object.insert("lookalikeDecoys".to_string(), json!(lookalikes));
    }
    stored
}

#[cfg(test)]
mod tests {
    //! tests/unit/tasks/puzzle/backgroundBuffer.unit.test.ts, and the vectors of
    //! generate-puzzle.ts for the deterministic parts.
    use super::*;
    use crate::mobile_signals::{derive_mobile_verdict, MobileSignals};
    use std::collections::HashSet;

    /// puzzleEscalationFloor.unit.test.ts, "the hardest-of helpers".
    #[test]
    fn takes_the_largest_decoy_counts_and_later_sources_for_the_rest() {
        let (site, session, traffic) = (
            serde_json::json!({ "decoyCount": 8, "holeDarken": 1, "decoyHoleDarken": 1 }),
            serde_json::json!({ "decoyCount": 3, "lookalikeDecoys": 1 }),
            serde_json::json!({ "lookalikeDecoys": 0, "holeDarken": 0.55, "decoyHoleDarken": 0.7 }),
        );
        let resolved: PuzzleRenderSettings = resolve_escalated_puzzle_render_settings(&[Some(&site), Some(&session), Some(&traffic)]);
        assert_eq!(resolved.decoy_count, 8.0);
        assert_eq!(resolved.lookalike_decoys, Some(1.0));
        assert_eq!(resolved.hole_darken, 0.55);
        assert_eq!(resolved.decoy_hole_darken, 0.7);
    }

    #[test]
    fn falls_back_to_the_defaults_when_no_source_sets_a_count() {
        assert_eq!(resolve_escalated_puzzle_render_settings(&[None]).decoy_count, resolve_escalated_puzzle_render_settings(&[]).decoy_count);
    }

    #[test]
    fn picks_the_smallest_tolerance_and_ignores_missing_ones() {
        assert_eq!(tightest_puzzle_tolerance(&[None, Some(12.0), Some(9.0), None]), Some(9.0));
        assert_eq!(tightest_puzzle_tolerance(&[None]), None);
    }

    fn buffer(capacity: usize, refill_interval_ms: u64) -> Arc<PuzzleBackgroundBuffer> {
        let options: PuzzleBufferOptions = PuzzleBufferOptions { capacity, refill_interval_ms, ..PuzzleBufferOptions::default() };
        PuzzleBackgroundBuffer::create(options, Arc::new(prosopo_puzzle_assets::create_seed)).expect("primes")
    }

    #[tokio::test]
    async fn primes_to_capacity_so_the_first_request_pays_nothing() {
        let buffer = buffer(4, 1_000_000);
        assert_eq!(buffer.depth(), 4);
        assert_eq!(buffer.starvations(), 0);
    }

    #[tokio::test]
    async fn never_hands_the_same_background_out_twice() {
        let buffer = buffer(4, 1_000_000);
        let mut seen: HashSet<Vec<u8>> = HashSet::new();
        for _ in 0..8 {
            assert!(seen.insert(buffer.take().expect("a background").seed));
        }
    }

    #[tokio::test]
    async fn drains_as_it_is_consumed() {
        let buffer = buffer(3, 1_000_000);
        buffer.take().expect("a background");
        assert_eq!(buffer.depth(), 2);
        buffer.take().expect("a background");
        assert_eq!(buffer.depth(), 1);
    }

    #[tokio::test]
    async fn still_serves_a_background_when_it_has_run_dry_and_counts_the_starvation() {
        let buffer = buffer(1, 1_000_000);
        buffer.take().expect("a background");
        let dry: SeededBackground = buffer.take().expect("a background");
        assert_eq!(dry.image.data.len(), (DEFAULT_GEOMETRY.width * DEFAULT_GEOMETRY.height * 4) as usize);
        assert_eq!(buffer.starvations(), 1);
    }

    #[tokio::test]
    async fn serves_the_background_its_seed_produces() {
        let buffer = buffer(1, 1_000_000);
        let taken: SeededBackground = buffer.take().expect("a background");
        assert_eq!(create_background(&DEFAULT_GEOMETRY, &taken.seed).expect("renders"), taken.image);
    }

    /// A sampler whose draws are scripted.
    struct Scripted {
        floats: Mutex<Vec<f64>>,
        ints: Mutex<Vec<u32>>,
    }

    impl SamplerRandom for Scripted {
        fn unit_float(&self) -> f64 {
            self.floats.lock().expect("lock").remove(0)
        }

        fn below(&self, bound: u32) -> u32 {
            let drawn: u32 = self.ints.lock().expect("lock").remove(0);
            assert!(drawn < bound);
            drawn
        }
    }

    #[test]
    fn interleaves_the_halves_and_visits_every_bucket_per_round() {
        let scripted: Arc<Scripted> = Arc::new(Scripted { floats: Mutex::new(vec![0.5; 8]), ints: Mutex::new(vec![0, 0, 0, 0, 0, 0, 1]) });
        let sampler: StratifiedSampler = StratifiedSampler::new(8, scripted);
        let buckets: Vec<f64> = (0..8).map(|_| (sampler.sample(0.0, 8.0) - 0.5).round()).collect();
        let mut sorted: Vec<f64> = buckets.clone();
        sorted.sort_by(f64::total_cmp);
        assert_eq!(sorted, [0.0, 1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0]);
        for pair in buckets.chunks(2) {
            assert!((pair[0] < 4.0) != (pair[1] < 4.0), "{buckets:?}");
        }
    }

    #[test]
    fn returns_min_for_an_empty_range() {
        let sampler: StratifiedSampler = StratifiedSampler::new(8, Arc::new(OsSamplerRandom));
        assert_eq!(sampler.sample(0.3, 0.3), 0.3);
        assert_eq!(sampler.sample(0.3, 0.1), 0.3);
    }

    #[test]
    fn sizes_a_piece_in_whole_pixels_within_the_range() {
        let sampler: StratifiedSampler = StratifiedSampler::new(8, Arc::new(OsSamplerRandom));
        for _ in 0..64 {
            let size: u32 = sample_puzzle_piece_size(&sampler, ScaleRange { min: 0.15, max: 0.45 });
            assert!((45..=135).contains(&size), "{size}");
        }
        assert_eq!(sample_puzzle_piece_size(&sampler, ScaleRange { min: 0.0, max: 0.0 }), 1);
    }

    #[test]
    fn rounds_a_piece_size_half_up() {
        let sampler: StratifiedSampler = StratifiedSampler::new(8, Arc::new(OsSamplerRandom));
        assert_eq!(sample_puzzle_piece_size(&sampler, ScaleRange { min: 0.1517, max: 0.1517 }), 46);
        assert_eq!(sample_puzzle_piece_size(&sampler, ScaleRange { min: 0.1515, max: 0.1515 }), 45);
    }

    #[tokio::test]
    async fn tops_back_up_on_its_timer_without_overfilling() {
        let buffer = buffer(2, 5);
        buffer.take().expect("a background");
        buffer.take().expect("a background");
        // Each top-up renders backgrounds on a blocking thread, which a loaded machine can hold
        // up for far longer than the timer's period, so the wait is for the refill itself.
        let deadline: tokio::time::Instant = tokio::time::Instant::now() + Duration::from_secs(60);
        while buffer.depth() < 2 {
            assert!(tokio::time::Instant::now() < deadline, "the buffer did not top back up");
            tokio::time::sleep(Duration::from_millis(5)).await;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
        assert_eq!(buffer.depth(), 2);
        assert_eq!(buffer.starvations(), 0);
    }

    fn vectors() -> Value {
        serde_json::from_str(include_str!("../equivalence/puzzle-vectors.json")).expect("puzzle-vectors.json parses")
    }

    #[test]
    fn equivalence_derives_the_mobile_verdict_as_the_ts_does() {
        let vectors: Value = vectors();
        let cases: &Vec<Value> = vectors["mobile"].as_array().expect("cases");
        assert!(cases.len() > 3000);
        for case in cases {
            let signals: &Value = &case["signals"];
            let headers: Option<bson::Document> = signals.get("headers").map(|headers| bson::serialize_to_document(headers).expect("a document"));
            let verdict = derive_mobile_verdict(&MobileSignals {
                user_agent: signals["userAgent"].as_str(),
                headers: headers.as_ref(),
                carrier_network: signals["carrierNetwork"].as_bool(),
                tcp_mss: signals["tcpMss"].as_f64(),
                web_view: signals["webView"].as_bool(),
                device_capability: signals["deviceCapability"].as_str(),
                touch_event_count: signals["touchEventCount"].as_f64(),
            });
            let expected: &Value = &case["verdict"];
            assert_eq!(json!(verdict.is_mobile), expected["isMobile"], "{signals}");
            assert_eq!(json!(verdict.corroborated), expected["corroborated"], "{signals}");
            assert_eq!(Some(verdict.score), expected["score"].as_f64(), "{signals}");
            assert_eq!(json!(verdict.evidence), expected["evidence"], "{signals}");
        }
    }

    #[test]
    fn equivalence_resolves_puzzle_render_settings_and_scale_as_the_ts_does() {
        let vectors: Value = vectors();
        let present = |value: &Value| -> Option<Value> { (!value.is_null()).then(|| value.clone()) };
        for case in vectors["render"].as_array().expect("cases") {
            let (site, routed) = (present(&case["site"]), present(&case["routed"]));
            let resolved: PuzzleRenderSettings = resolve_puzzle_render_settings(&[site.as_ref(), routed.as_ref()]);
            let stored: Value = stored_render_settings(&resolved);
            for key in ["decoyCount", "decoyEdgeDarkness", "decoyBodyBrightness", "holeDarken", "decoyHoleDarken", "lookalikeDecoys"] {
                assert_eq!(stored[key].as_f64(), case["resolved"][key].as_f64(), "{key} for {case}");
            }
        }
        for case in vectors["scale"].as_array().expect("cases") {
            let (site, routed) = (present(&case["site"]), present(&case["routed"]));
            let range: ScaleRange = resolve_puzzle_piece_scale_range(&[site.as_ref(), routed.as_ref()]);
            assert_eq!(Some(range.min), case["resolved"]["min"].as_f64(), "{case}");
            assert_eq!(Some(range.max), case["resolved"]["max"].as_f64(), "{case}");
        }
    }

    #[test]
    fn equivalence_offers_the_image_switch_as_the_ts_does() {
        for case in vectors()["imageSwitch"].as_array().expect("cases") {
            assert_eq!(json!(is_puzzle_image_switch_available(Some(&case["settings"]))), case["available"], "{case}");
        }
    }

    /// tests/unit/tasks/puzzleDifficulty.unit.test.ts
    #[test]
    fn keeps_the_margin_when_hole_darken_leaves_no_room_above_it() {
        let over: Value = json!({ "holeDarken": 1, "decoyHoleDarken": 0.8 });
        let resolved: PuzzleRenderSettings = resolve_puzzle_render_settings(&[Some(&over)]);
        assert_eq!(resolved.hole_darken, MAX_HOLE_DARKEN);
        assert!(resolved.decoy_hole_darken <= 1.0);
        assert!(resolved.decoy_hole_darken - resolved.hole_darken >= MIN_DECOY_HOLE_DARKEN_MARGIN - 1e-9);
    }

    /// tests/unit/tasks/decoyCoverageCap.unit.test.ts
    mod decoy_coverage_cap {
        use super::*;

        const W: f64 = DEFAULT_GEOMETRY.width as f64;
        const H: f64 = DEFAULT_GEOMETRY.height as f64;
        const TOUCH_MIN_PIECE_SCALE: f64 = 0.2;

        fn px_for(scale: f64) -> f64 {
            prosopo_types::js_math_round(W * scale)
        }

        fn coverage(count: f64, piece: f64) -> f64 {
            count * piece * piece / (W * H)
        }

        fn cap(count: f64, piece: f64, max: f64) -> f64 {
            cap_decoy_count_for_coverage(count, piece, W, H, max)
        }

        #[test]
        fn leaves_a_render_that_is_already_within_the_ceiling_untouched() {
            let piece: f64 = px_for(0.19);
            assert!(coverage(21.0, piece) < MAX_DECOY_COVERAGE);
            assert_eq!(cap(21.0, piece, MAX_DECOY_COVERAGE), 21.0);
        }

        #[test]
        fn never_increases_the_count() {
            for scale in [0.09, 0.15, 0.22, 0.3, 0.45] {
                for count in [0.0, 1.0, 2.0, 3.0, 4.0, 10.0, 26.0, 40.0] {
                    assert!(cap(count, px_for(scale), MAX_DECOY_COVERAGE) <= count);
                }
            }
        }

        #[test]
        fn trims_the_crowded_corner_of_every_band_below_the_ceiling() {
            for band in PUZZLE_DIFFICULTY_LEVELS.iter() {
                let piece: f64 = px_for(band.piece_scale.max);
                let capped: f64 = cap(band.decoy_count.max, piece, MAX_DECOY_COVERAGE);
                if capped > MIN_DECOY_COUNT {
                    assert!(coverage(capped, piece) <= MAX_DECOY_COVERAGE);
                }
                assert!(capped < band.decoy_count.max);
            }
        }

        #[test]
        fn never_trims_below_the_floor() {
            assert_eq!(cap(40.0, px_for(0.9), MAX_DECOY_COVERAGE), MIN_DECOY_COUNT);
            assert_eq!(cap(2.0, px_for(0.9), MAX_DECOY_COVERAGE), MIN_DECOY_COUNT);
        }

        #[test]
        fn is_a_no_op_on_degenerate_geometry_rather_than_throwing() {
            assert_eq!(cap_decoy_count_for_coverage(12.0, 0.0, W, H, MAX_DECOY_COVERAGE), 12.0);
            assert_eq!(cap_decoy_count_for_coverage(12.0, 40.0, 0.0, 0.0, MAX_DECOY_COVERAGE), 12.0);
        }

        #[test]
        fn the_touch_ceiling_is_below_the_desktop_one() {
            assert!(MAX_DECOY_COVERAGE_TOUCH < MAX_DECOY_COVERAGE);
        }

        #[test]
        fn brings_every_bands_touch_floor_back_under_the_touch_ceiling() {
            for band in PUZZLE_DIFFICULTY_LEVELS.iter() {
                let touch_piece: f64 = px_for(band.piece_scale.min.max(TOUCH_MIN_PIECE_SCALE));
                let capped: f64 = cap(band.decoy_count.min, touch_piece, MAX_DECOY_COVERAGE_TOUCH);
                if capped > MIN_DECOY_COUNT {
                    assert!(coverage(capped, touch_piece) <= MAX_DECOY_COVERAGE_TOUCH);
                }
            }
        }

        #[test]
        fn level_4_on_touch_no_longer_always_buries_the_background() {
            let band: &PuzzleDifficultyBand = &PUZZLE_DIFFICULTY_LEVELS[4];
            let touch_piece: f64 = px_for(band.piece_scale.min.max(TOUCH_MIN_PIECE_SCALE));
            assert!(coverage(band.decoy_count.min, touch_piece) > 1.0);
            let capped: f64 = cap(band.decoy_count.min, touch_piece, MAX_DECOY_COVERAGE_TOUCH);
            assert!(coverage(capped, touch_piece) <= MAX_DECOY_COVERAGE_TOUCH);
        }
    }
}
