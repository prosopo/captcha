---
"@prosopo/widget-appearance": minor
"@prosopo/cli": patch
---

The appearance editor now has a **Start from** row offering the docs' example looks: Default, Green and square, Dark with orange, Pink and Dark navy. Picking one fills in its theme, colours, corners and font, which can then be changed further. Each button shows a small swatch of the look, and the button matching the current form is marked as chosen. The list is exported as `APPEARANCE_PRESETS`, with `isPreset` to check a form against one.
