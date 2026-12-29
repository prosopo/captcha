---
"@prosopo/types": patch
"@prosopo/provider": patch
---

`@prosopo/types` now exports one shared way to measure puzzle drops: `puzzleDistance` (straight-line distance between two points), `distanceToDrawnTarget` (distance from the dropped piece to the target hole where the widget actually drew it, after the background slid and zoomed during the drag), and `PUZZLE_BOARD_CENTRE`. The provider uses these instead of its own copy of the maths, so other code can measure drops the same way. Puzzle grading is unchanged.
