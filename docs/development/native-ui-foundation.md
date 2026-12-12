# Phase 3.2 — Native UI Foundation

> Historical development report (pre-public beta). Earlier editor layouts, server scopes, dashboard trials and validation results are not current release claims. See [current architecture](../architecture.md) and [current testing](../testing.md).

Reference: official HA Core 2026.12.0 / frontend 20261125.4.
The foundation is isolated from the existing editor. No preferences are written,
no backend changes are needed and no HA components are redefined.

## Reusable API

- `panel/native/compatibility.ts`: Lit reactive controller. Detects registered
  components and required properties; exposes native/loading/fallback status.
  Specialized selectors are loaded by HA itself, with bounded 5-second
  registration observation, one cancellable poll and stable fallback per
  connection. No private hashed imports or duplicate HA component library.
- `panel/native/events.ts`: typed decoders, controlled field and detail event
  readers, duplicate/unchanged/disabled/invalid filtering. HA may emit synthetic
  events during genuine user edits, so isTrusted is not used as a gate.
- `panel/native/controls.ts`: text/numeric/color input, select, switch, checkbox,
  slider, multiline, RGB, time, entity and icon pickers, button. All return Lit
  templates, take explicit state and emit changes to the owner. No persistence.
- `panel/native/surfaces.ts`: card, settings row, alert, expansion and controlled
  dialog. Missing modal falls back to an inline region, not an inaccessible fake
  modal. HTML fallbacks preserve usable controls rather than mimic HA styles.

Create one NativeCompatibility per view, pass it to render functions, and supply
the actual HA context to selectors. Keep validation and drafts in the owning
MHA view. Do not create a preference from an inherited value merely by rendering
a control. Use raw string input for validation and handle empty/invalid values
according to the registry; numbers from text fields are strings. Sliders yield
numbers, switches booleans, RGB selectors integer triples. Raw CSS color syntax,
alpha and CSS variable references must be handled by the owning color editor;
RGB alone is insufficient. Time accepts valid HH:MM[:SS] and normalizes to HH:MM.

## Verification

Eight new Vitest scenarios cover capability detection, stable fallback, lazy
registration, timeout and cleanup, typed event decoding, duplicate suppression,
disabled behavior, and preservation of false/zero/empty values.
The browser fixture imports the actual new render functions, builds in memory,
and mounts only into the isolated editor shadow root. It tests native fields,
selectors, cards, dialogs, initial/programmatic silence, and forced fallbacks.
No fixture code is shipped in the production bundle.

Run:
```sh
npm run check
npm test
npm run build
MHA_HA_URL=http://127.0.0.1:18136 MHA_TEST_OUTPUT=.lab/native-ui-foundation/chromium npx playwright test tests/e2e/native-foundation.spec.ts --project=chromium
```

## Scope and limits

No actual module, navigation, CSS or preference changes in 3.2. The existing
editor is deliberately untouched. Older frontend contracts, actual mobile
devices, all selector edge cases, advanced color editor and file import remain
to be tested in later phases. Native availability is a session capability check,
not a guarantee of every undocumented HA behavior. Selector timeout is based
on registration, not a guarantee of successful remote content loading.
The native time, entity and icon pickers are mounted in the browser fixture;
their complete interactive workflows are not yet covered. Expansion, alerts and
settings row are composed, not exhaustively tested. Production build remains
unchanged until these modules are imported by the real editor.

## Results — 2026-12-07

TypeScript check and production build passed. Vitest: 42/42 tests (8 new).
Playwright: 6/6 scenarios, 2 each on Chromium, Firefox and WebKit.
Reports: .lab/native-ui-foundation/chromium/results.json and
.lab/native-ui-foundation/cross-browser/results.json.
