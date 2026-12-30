# @prosopo/widget-appearance

## 0.2.11
### Patch Changes

- Updated dependencies [7b8e109]
- Updated dependencies [355efd3]
- Updated dependencies [070a7ed]
  - @prosopo/types@5.42.5
  - @prosopo/procaptcha-common@2.25.6
  - @prosopo/widget-skeleton@2.11.14

## 0.2.10
### Patch Changes

- Updated dependencies [8656ae9]
- Updated dependencies [37ff30a]
  - @prosopo/types@5.42.4
  - @prosopo/procaptcha-common@2.25.5
  - @prosopo/widget-skeleton@2.11.13

## 0.2.9
### Patch Changes

- Updated dependencies [aef11df]
- Updated dependencies [a0a331a]
  - @prosopo/types@5.42.3
  - @prosopo/procaptcha-common@2.25.4
  - @prosopo/widget-skeleton@2.11.12

## 0.2.8
### Patch Changes

- Updated dependencies [0d40796]
  - @prosopo/types@5.42.2
  - @prosopo/procaptcha-common@2.25.3
  - @prosopo/widget-skeleton@2.11.11

## 0.2.7
### Patch Changes

- Updated dependencies [de615ad]
- Updated dependencies [4d89269]
  - @prosopo/types@5.42.1
  - @prosopo/procaptcha-common@2.25.2
  - @prosopo/widget-skeleton@2.11.10

## 0.2.6
### Patch Changes

- Updated dependencies [abda5b1]
  - @prosopo/types@5.42.0
  - @prosopo/procaptcha-common@2.25.1
  - @prosopo/widget-skeleton@2.11.9

## 0.2.5
### Patch Changes

- Updated dependencies [81c3d08]
  - @prosopo/types@5.41.0
  - @prosopo/procaptcha-common@2.25.0
  - @prosopo/widget-skeleton@2.11.8

## 0.2.4
### Patch Changes

- Updated dependencies [8ca5d33]
  - @prosopo/procaptcha-common@2.24.3

## 0.2.3
### Patch Changes

- Updated dependencies [7737f83]
  - @prosopo/types@5.40.0
  - @prosopo/procaptcha-common@2.24.2
  - @prosopo/widget-skeleton@2.11.7

## 0.2.2
### Patch Changes

- Updated dependencies [a7b2c42]
- Updated dependencies [f5d1c3d]
- Updated dependencies [9aca715]
  - @prosopo/types@5.39.0
  - @prosopo/procaptcha-common@2.24.1
  - @prosopo/widget-skeleton@2.11.6

## 0.2.1
### Patch Changes

- Updated dependencies [cd7675f]
- Updated dependencies [dab9014]
- Updated dependencies [0d590bc]
- Updated dependencies [555198b]
- Updated dependencies [7c8754d]
  - @prosopo/types@5.38.0
  - @prosopo/procaptcha-common@2.24.0
  - @prosopo/widget-skeleton@2.11.5

## 0.2.0
### Minor Changes

- 61047b8: The appearance editor now has a **Start from** row offering the docs' example looks: Default, Green and square, Dark with orange, Pink and Dark navy. Picking one fills in its theme, colours, corners and font, which can then be changed further. Each button shows a small swatch of the look, and the button matching the current form is marked as chosen. The list is exported as `APPEARANCE_PRESETS`, with `isPreset` to check a form against one.

### Patch Changes

  - @prosopo/procaptcha-common@2.23.28

## 0.1.0
### Minor Changes

- 7735f1b: New package: the widget appearance editor. It has controls for theme, colours, corners and font, a live preview drawn with the real widget skeleton and checkbox, and the matching HTML or JavaScript embed code. `mountAppearanceEditor` works without any framework, so the portal and the docs can both use it. Every colour, radius and font in the editor comes from a CSS custom property (`--pa-accent`, `--pa-border` and so on), so each host page can match the editor to its own look. The form helpers (`appearanceOf`, `siteAppearanceOf`, `appearanceToForm`, `htmlSnippet`, `jsSnippet`) are exported too.

### Patch Changes

- Updated dependencies [7735f1b]
- Updated dependencies [26150e5]
- Updated dependencies [256d73d]
- Updated dependencies [4e10911]
  - @prosopo/procaptcha-common@2.23.27
  - @prosopo/types@5.37.0
  - @prosopo/widget-skeleton@2.11.4
