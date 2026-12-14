---
"@prosopo/widget-appearance": minor
---

New package: the widget appearance editor. It has controls for theme, colours, corners and font, a live preview drawn with the real widget skeleton and checkbox, and the matching HTML or JavaScript embed code. `mountAppearanceEditor` works without any framework, so the portal and the docs can both use it. Every colour, radius and font in the editor comes from a CSS custom property (`--pa-accent`, `--pa-border` and so on), so each host page can match the editor to its own look. The form helpers (`appearanceOf`, `siteAppearanceOf`, `appearanceToForm`, `htmlSnippet`, `jsSnippet`) are exported too.
