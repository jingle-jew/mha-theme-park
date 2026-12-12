# Phase 3.6 — Native Styling Cleanup

> Historical development report (pre-public beta). Earlier editor layouts, server scopes, dashboard trials and validation results are not current release claims. See [current architecture](../architecture.md) and [current testing](../testing.md).

Reference: HA Core 2026.12.0 / official frontend 20261125.4.

The panel stylesheet is now limited to composition, semantic HTML fallbacks,
and deliberate miniature illustrations. Removed obsolete custom navigation,
card surfaces, segmented controls, switches, field decorations, button
variants, and unused layout selectors. The real HA components retain their
own native appearance and interaction states.

The shell inherits HA body font family, font size, weight, line height,
heading sizes, foreground and background colors, semantic error color,
spacing tokens and native card appearance. No fixed light/dark scheme is
imposed. Native list rows and controls retain HA's shadow-root styling.
The preview tiles retain only necessary layout/selection indication, and
the synthetic dashboard illustrations keep their own intentional sample
geometry and colors. Responsive sizing, preview layout, native scope popup,
dialog layout and semantic fallbacks remain local to MHA.

## Size

Panel stylesheet: 25,085 to 15,215 bytes (-39.35%); 338 to 193 lines.
Vite panel chunk: 114.25 to 104.23 kB (gzip 37.46 to 34.97 kB).
No runtime effect adapters, preference schemas or backend changes.

## Validation

TypeScript, 48/48 Vitest and production build passed.
9/9 new styling scenarios across Chromium, Firefox and WebKit:
- actual HA theme changes (light, dark, custom card radius/border/shadow/
  background, then default restoration) and unchanged backend preferences;
- inherited typography tokens, tested with browser-local token overrides;
- nine pages at 390 px without horizontal main-content overflow, plus
  opening and closing the native color dialog.

Reports: .lab/native-ui-styling/chromium and cross-browser.
The typography probe does not modify HA theme configuration. The styling
tests use safe mode for theme-only checks; full runtime effect and browser
regression coverage belongs to phase 3.7. Real device tests and older HA
versions remain unverified. No production deployment or restart.

Four additional targeted Chromium regressions passed: editor preview/save/
cancel/reset and accessibility, native module controls and draft boundaries,
local JSON import into drafts, and advanced color alpha/confirmation.
Total: 48 unit tests and 13 browser scenarios, all passed.
Regression report: .lab/native-ui-styling/regression/results.json.
