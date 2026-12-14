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

/**
 * Every rule is scoped to `.pa-editor`, and every colour, radius and font comes
 * from a custom property, so each host page can match the editor to itself:
 *
 *   --pa-accent, --pa-on-accent, --pa-text, --pa-muted, --pa-border,
 *   --pa-field, --pa-error, --pa-stage-light, --pa-stage-dark,
 *   --pa-code-bg, --pa-code-text, --pa-radius, --pa-font, --pa-mono
 */
export const EDITOR_CSS = `
.pa-editor {
	--pa-accent-value: var(--pa-accent, #4e439f);
	--pa-on-accent-value: var(--pa-on-accent, #ffffff);
	--pa-text-value: var(--pa-text, #1f2937);
	--pa-muted-value: var(--pa-muted, #6b7280);
	--pa-border-value: var(--pa-border, #d1d5db);
	--pa-field-value: var(--pa-field, #ffffff);
	--pa-error-value: var(--pa-error, #dc2626);
	--pa-radius-value: var(--pa-radius, 6px);
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
	gap: 1.5rem;
	color: var(--pa-text-value);
	font-family: var(--pa-font, inherit);
	font-size: 0.875rem;
	line-height: 1.4;
}
.pa-editor *, .pa-editor *::before, .pa-editor *::after { box-sizing: border-box; }
.pa-editor button, .pa-editor input { font: inherit; margin: 0; }
.pa-editor .pa-controls, .pa-editor .pa-output { min-width: 0; }
.pa-editor .pa-toolbar { display: flex; justify-content: flex-end; }
.pa-editor .pa-reset {
	background: none; border: 0; padding: 0; cursor: pointer;
	color: var(--pa-muted-value); text-decoration: underline;
}
.pa-editor .pa-field { display: block; border: 0; padding: 0; margin: 0 0 1rem; min-width: 0; }
.pa-editor .pa-label { display: block; font-weight: 600; margin: 0 0 0.25rem; padding: 0; }
.pa-editor .pa-segmented {
	display: inline-flex; border: 1px solid var(--pa-border-value);
	border-radius: var(--pa-radius-value); overflow: hidden;
}
.pa-editor .pa-segment {
	border: 0; padding: 0.375rem 0.75rem; cursor: pointer;
	background: var(--pa-field-value); color: var(--pa-text-value);
}
.pa-editor .pa-segment + .pa-segment { border-left: 1px solid var(--pa-border-value); }
.pa-editor .pa-segment[aria-pressed="true"] {
	background: var(--pa-accent-value); color: var(--pa-on-accent-value);
}
.pa-editor .pa-presets { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.pa-editor .pa-preset {
	display: inline-flex; align-items: center; gap: 0.375rem; cursor: pointer;
	padding: 0.25rem 0.625rem 0.25rem 0.25rem;
	border: 1px solid var(--pa-border-value); border-radius: var(--pa-radius-value);
	background: var(--pa-field-value); color: var(--pa-text-value);
}
.pa-editor .pa-preset[aria-pressed="true"] {
	border-color: var(--pa-accent-value); box-shadow: 0 0 0 1px var(--pa-accent-value);
}
.pa-editor .pa-preset-swatch {
	display: inline-flex; align-items: center; justify-content: center;
	width: 1.5rem; height: 1.5rem; border: 1px solid; border-radius: 4px;
}
.pa-editor .pa-preset-dot { width: 0.625rem; height: 0.625rem; border-radius: 50%; }
.pa-editor .pa-input {
	display: block; width: 100%; padding: 0.375rem 0.5rem;
	border: 1px solid var(--pa-border-value); border-radius: var(--pa-radius-value);
	background: var(--pa-field-value); color: var(--pa-text-value);
}
.pa-editor .pa-input[aria-invalid="true"] { border-color: var(--pa-error-value); }
.pa-editor .pa-error { display: block; color: var(--pa-error-value); font-size: 0.75rem; margin-top: 0.25rem; }
.pa-editor .pa-error[hidden] { display: none; }
.pa-editor .pa-colours { display: grid; gap: 0.5rem; }
.pa-editor .pa-colour { display: flex; align-items: center; gap: 0.5rem; min-width: 0; }
.pa-editor .pa-swatch {
	width: 2rem; height: 2rem; flex-shrink: 0; padding: 0; cursor: pointer;
	border: 1px solid var(--pa-border-value); border-radius: var(--pa-radius-value);
	background: none;
}
.pa-editor .pa-colour-text { flex: 1; min-width: 0; }
.pa-editor .pa-colour-name { font-weight: 600; }
.pa-editor .pa-hint { color: var(--pa-muted-value); font-size: 0.75rem; margin: 0; }
.pa-editor .pa-colour .pa-hint { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pa-editor .pa-hex { width: 6.5rem; flex-shrink: 0; font-family: var(--pa-mono, ui-monospace, monospace); }
.pa-editor .pa-stage {
	display: grid; gap: 0.75rem; padding: 1rem; border-radius: var(--pa-radius-value);
	background: var(--pa-stage-light, #f9fafb);
}
.pa-editor .pa-stage[data-mode="dark"] { background: var(--pa-stage-dark, #111827); }
.pa-editor .pa-preview { pointer-events: none; }
.pa-editor .pa-output > .pa-hint { margin: 1rem 0 0.5rem; }
.pa-editor .pa-code-bar {
	display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.25rem;
}
.pa-editor .pa-copy {
	border: 1px solid var(--pa-border-value); border-radius: var(--pa-radius-value);
	background: var(--pa-field-value); color: var(--pa-text-value);
	padding: 0.25rem 0.75rem; cursor: pointer;
}
.pa-editor .pa-code {
	margin: 0; padding: 0.75rem; overflow-x: auto; border-radius: var(--pa-radius-value);
	background: var(--pa-code-bg, #111827); color: var(--pa-code-text, #f3f4f6);
	font-family: var(--pa-mono, ui-monospace, monospace); font-size: 0.75rem;
}
`;
