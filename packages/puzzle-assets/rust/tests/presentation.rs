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

// Ported from src/tests/presentation.unit.test.ts

use std::collections::{HashMap, HashSet};

use crate::background::GRAIN_AMPLITUDE;
use crate::{
    apply_effects, create_prng, recess_shadow, regrain, sample_presentation, BoardEffect, CellSite,
    EffectKind, NoiseLattice, Point, RgbaImage, EVEN_RECESS_STYLE,
};

const SEED: &[u8] = b"0123456789abcdef";

fn solid_square(size: u32, inset: u32) -> RgbaImage {
    let mut data = vec![0u8; (size * size * 4) as usize];
    for y in inset..size - inset {
        for x in inset..size - inset {
            let i = ((y * size + x) * 4) as usize;
            data[i..i + 4].copy_from_slice(&[200, 100, 50, 255]);
        }
    }
    RgbaImage {
        data,
        width: size,
        height: size,
    }
}

fn seed_for(i: u32) -> Vec<u8> {
    let mut seed = vec![0u8; 16];
    seed[..4].copy_from_slice(&i.to_le_bytes());
    seed
}

fn family_of(kind: EffectKind) -> &'static str {
    match kind {
        EffectKind::Stripes
        | EffectKind::Waves
        | EffectKind::Sawtooth
        | EffectKind::Tangent
        | EffectKind::Polynomial => "stripes",
        other => other.name(),
    }
}

fn red_at(image: &RgbaImage, x: u32, y: u32) -> i32 {
    i32::from(image.data[((y * image.width + x) * 4) as usize])
}

mod sample_presentation {
    use super::*;

    #[test]
    fn draws_the_same_presentation_from_the_same_seed() {
        let a = sample_presentation(&mut create_prng(SEED).unwrap(), 300, 200);
        let b = sample_presentation(&mut create_prng(SEED).unwrap(), 300, 200);
        assert_eq!(a, b);
    }

    #[test]
    fn lays_one_to_three_effects_of_different_families_over_every_board() {
        for i in 0..200 {
            let presentation =
                sample_presentation(&mut create_prng(&seed_for(i)).unwrap(), 300, 200);
            let effects = &presentation.effects;
            assert!((1..=3).contains(&effects.len()));
            let families: Vec<&str> = effects.iter().map(|e| family_of(e.kind())).collect();
            let distinct: HashSet<&str> = families.iter().copied().collect();
            assert_eq!(distinct.len(), families.len());
        }
    }

    #[test]
    fn draws_the_stripe_profiles_no_more_often_than_any_other_family() {
        let mut counts: HashMap<&str, u32> = HashMap::new();
        for i in 0..4000 {
            let presentation =
                sample_presentation(&mut create_prng(&seed_for(i)).unwrap(), 300, 200);
            for effect in &presentation.effects {
                *counts.entry(family_of(effect.kind())).or_default() += 1;
            }
        }
        let stripes = f64::from(counts.get("stripes").copied().unwrap_or(0));
        for (family, n) in &counts {
            if *family != "stripes" {
                assert!(stripes < f64::from(*n) * 1.25, "{family}");
            }
        }
    }
}

mod apply_effects {
    use super::*;

    #[test]
    fn leaves_the_image_alone_with_no_effects() {
        let mut image = solid_square(20, 0);
        let before = image.data.clone();
        apply_effects(&mut image, &[], 0.0, 0.0);
        assert_eq!(image.data, before);
    }

    #[test]
    fn changes_opaque_pixels_and_skips_transparent_ones() {
        let mut image = solid_square(20, 5);
        let before = image.data.clone();
        let rings = BoardEffect::Rings {
            x: 3.0,
            y: 3.0,
            period: 8.0,
            amplitude: 0.15,
        };
        apply_effects(&mut image, &[rings], 0.0, 0.0);
        assert_eq!(image.data[0..4], before[0..4]);
        assert_ne!(image.data, before);
    }

    #[test]
    fn shifts_hue_under_a_swirl() {
        let mut image = solid_square(20, 0);
        let swirl = BoardEffect::Swirl {
            x: 0.0,
            y: 0.0,
            degrees_per_turn: 0.0,
            degrees_per_pixel: 4.0,
        };
        apply_effects(&mut image, &[swirl], 0.0, 0.0);
        let i = ((10 * 20 + 10) * 4) as usize;
        assert_ne!(image.data[i + 2], 50);
    }

    #[test]
    fn darkens_pixels_on_a_scribble_and_leaves_the_rest() {
        let mut image = solid_square(20, 0);
        let scribbles = BoardEffect::Scribbles {
            strokes: vec![vec![Point { x: 0.0, y: 10.0 }, Point { x: 19.0, y: 10.0 }]],
            width: 2.0,
            darkness: 0.25,
        };
        apply_effects(&mut image, &[scribbles], 0.0, 0.0);
        assert!(red_at(&image, 10, 10) < 200);
        assert_eq!(red_at(&image, 10, 2), 200);
    }

    #[test]
    fn bends_wave_stripes_so_one_stripe_does_not_keep_a_constant_brightness() {
        let mut straight = solid_square(60, 0);
        let mut wavy = solid_square(60, 0);
        let stripes = BoardEffect::Stripes {
            angle: 0.0,
            period: 12.0,
            amplitude: 0.1,
        };
        let waves = BoardEffect::Waves {
            angle: 0.0,
            period: 12.0,
            amplitude: 0.1,
            wavelength: 40.0,
            sway: 6.0,
        };
        apply_effects(&mut straight, &[stripes], 0.0, 0.0);
        apply_effects(&mut wavy, &[waves], 0.0, 0.0);
        let red_down_column = |image: &RgbaImage, x: u32| -> HashSet<i32> {
            (0..60).map(|y| red_at(image, x, y)).collect()
        };
        assert_eq!(red_down_column(&straight, 5).len(), 1);
        assert!(red_down_column(&wavy, 5).len() > 1);
    }

    #[test]
    fn ramps_sawtooth_stripes_up_slowly_and_drops_them_at_once() {
        let mut image = solid_square(40, 0);
        let sawtooth = BoardEffect::Sawtooth {
            angle: 0.0,
            period: 20.0,
            amplitude: 0.1,
        };
        apply_effects(&mut image, &[sawtooth], 0.0, 0.0);
        let red = |x: u32| red_at(&image, x, 0);
        for x in 1..20 {
            assert!(red(x) >= red(x - 1));
        }
        assert!(red(20) < red(19) - 30);
    }

    #[test]
    fn keeps_tangent_bands_flat_in_the_middle_and_steep_at_the_ends() {
        let mut image = solid_square(40, 0);
        let tangent = BoardEffect::Tangent {
            angle: 0.0,
            period: 40.0,
            amplitude: 0.1,
            limit: 4.0,
        };
        apply_effects(&mut image, &[tangent], 0.0, 0.0);
        let red = |x: u32| red_at(&image, x, 0);
        assert!((red(21) - red(19)).abs() < 4);
        assert!(red(39) - red(33) > 8);
        assert!(red(0) <= 180 + 1);
        assert!(red(39) <= 220);
    }

    #[test]
    fn keeps_a_random_polynomial_profile_inside_the_effect_amplitude() {
        let mut checked = 0;
        for seed in 0..1000 {
            let presentation =
                sample_presentation(&mut create_prng(&seed_for(seed)).unwrap(), 60, 40);
            let Some(polynomial) = presentation
                .effects
                .iter()
                .find(|e| e.kind() == EffectKind::Polynomial)
            else {
                continue;
            };
            let BoardEffect::Polynomial { amplitude, .. } = polynomial else {
                continue;
            };
            checked += 1;
            let mut image = solid_square(60, 0);
            apply_effects(&mut image, std::slice::from_ref(polynomial), 0.0, 0.0);
            let low = (200.0 * (1.0 - amplitude)).floor() as u8;
            let high = (200.0 * (1.0 + amplitude)).ceil() as u8;
            for red in image.data.iter().step_by(4) {
                assert!((low..=high).contains(red));
            }
        }
        assert!(checked > 5);
    }

    #[test]
    fn shapes_stripes_by_the_polynomial_it_is_given() {
        let mut image = solid_square(40, 0);
        let parabola = BoardEffect::Polynomial {
            angle: 0.0,
            period: 40.0,
            amplitude: 0.1,
            coefficients: vec![0.0, 0.0, 1.0],
            mid: 0.5,
            half_range: 0.5,
        };
        apply_effects(&mut image, &[parabola], 0.0, 0.0);
        let red = |x: u32| red_at(&image, x, 0);
        assert_eq!(red(0), 180);
        assert!(red(20) < red(30));
        assert!(red(30) - red(20) < red(39) - red(30));
    }

    #[test]
    fn tints_each_mosaic_cell_by_its_own_site() {
        let mut image = solid_square(40, 0);
        let cells = BoardEffect::Cells {
            sites: vec![
                CellSite {
                    x: 5.0,
                    y: 20.0,
                    hue: 0.0,
                    gain: 0.9,
                },
                CellSite {
                    x: 35.0,
                    y: 20.0,
                    hue: 0.0,
                    gain: 1.1,
                },
            ],
            softness: 4.0,
        };
        apply_effects(&mut image, &[cells], 0.0, 0.0);
        let red = |x: u32| red_at(&image, x, 20);
        assert_eq!(red(2), 180);
        assert_eq!(red(38), 220);
        assert!(red(20) > red(2));
        assert!(red(20) < red(38));
    }

    #[test]
    fn keeps_marble_veins_inside_the_effect_amplitude() {
        let mut image = solid_square(60, 0);
        let veins = BoardEffect::Marble {
            octaves: vec![NoiseLattice {
                spacing: 20.0,
                columns: 4,
                rows: 4,
                values: vec![0.5; 16],
            }],
            angle: 0.0,
            frequency: 0.2,
            turbulence: 2.0,
            amplitude: 0.1,
            hue: 0.0,
        };
        apply_effects(&mut image, &[veins], 0.0, 0.0);
        let mut reds = HashSet::new();
        for red in image.data.iter().step_by(4) {
            reds.insert(*red);
            assert!((180..=220).contains(red));
        }
        assert!(reds.len() > 10);
    }

    #[test]
    fn reads_the_effect_from_the_offset_it_is_given() {
        let mut at_origin = solid_square(20, 0);
        let mut shifted = solid_square(20, 0);
        let stripes = BoardEffect::Stripes {
            angle: 0.0,
            period: 10.0,
            amplitude: 0.1,
        };
        apply_effects(&mut at_origin, std::slice::from_ref(&stripes), 0.0, 0.0);
        apply_effects(&mut shifted, &[stripes], 3.0, 0.0);
        assert_ne!(shifted.data, at_origin.data);
    }
}

mod recess_shadow {
    use super::*;

    #[test]
    fn matches_the_even_inner_shadow_when_the_light_has_no_bias() {
        let value = recess_shadow(-1.0, 3.0, 10.0, 20.0, 0.45, &EVEN_RECESS_STYLE);
        assert!((value - 0.45 * (1.0 - 1.0 / 3.0)).abs() < 5e-3);
    }

    #[test]
    fn is_zero_away_from_the_outline() {
        assert_eq!(
            recess_shadow(-5.0, 10.0, 10.0, 20.0, 0.45, &EVEN_RECESS_STYLE),
            0.0
        );
    }
}

mod regrain {
    use super::*;

    fn random_image(width: u32, height: u32) -> RgbaImage {
        let mut prng = create_prng(&[3u8; 16]).unwrap();
        let data = (0..(width * height * 4) as usize)
            .map(|i| {
                if i % 4 == 3 {
                    255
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
    fn is_a_3x3_median_per_channel_plus_fresh_grain() {
        let mut image = random_image(13, 9);
        let source = image.data.clone();
        regrain(&mut image, SEED).unwrap();

        let mut prng = create_prng(SEED).unwrap();
        for y in 0..9i32 {
            for x in 0..13i32 {
                let noise = (prng.next() - 0.5) * 2.0 * GRAIN_AMPLITUDE;
                for c in 0..3usize {
                    let mut window: Vec<u8> = Vec::with_capacity(9);
                    for dy in -1..=1 {
                        for dx in -1..=1 {
                            let sx = (x + dx).clamp(0, 12) as usize;
                            let sy = (y + dy).clamp(0, 8) as usize;
                            window.push(source[(sy * 13 + sx) * 4 + c]);
                        }
                    }
                    window.sort_unstable();
                    let expected = (f64::from(window[4]) + noise + 0.5)
                        .floor()
                        .clamp(0.0, 255.0) as u8;
                    assert_eq!(image.data[(y as usize * 13 + x as usize) * 4 + c], expected);
                }
            }
        }
    }
}
