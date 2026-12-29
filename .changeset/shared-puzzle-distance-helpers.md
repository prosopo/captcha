---
"@prosopo/util": patch
"@prosopo/types": patch
"@prosopo/procaptcha-puzzle": patch
"@prosopo/provider": patch
---

Puzzle board geometry now lives in `@prosopo/util` (`puzzleGeometry`) instead of `@prosopo/types`, which is meant for types only. It gains two helpers so every consumer measures a puzzle drop the same way: `puzzleDistance` (straight-line distance between two points) and `distanceToDrawnTarget` (distance from the dropped piece to the target hole where the widget actually drew it, after the background slid and zoomed during the drag). The board centre is now exported as `PUZZLE_BOARD_CENTRE`.

The widget and the provider import the geometry from `@prosopo/util`, and the provider's puzzle grading uses the new helpers instead of its own copy of the maths. Grading is unchanged. `@prosopo/types` still re-exports the geometry, marked deprecated, so existing imports keep working.
