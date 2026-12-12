# Phase 3.1 — Native component lab

> Historical development report (pre-public beta). Earlier editor layouts, server scopes, dashboard trials and validation results are not current release claims. See [current architecture](../architecture.md) and [current testing](../testing.md).

Reference: Home Assistant Core 2026.12.0 / official frontend 20261125.4.
Probes use the existing MHA editor's shadow root, inside the HA application context.
No frontend code is bundled or imported from hashed HA assets. No preferences or
production entities are changed by the probes.

## Component contracts observed in the browser

| Component | Inputs | Event / output |
| --- | --- | --- |
| ha-input | value, type, min, max, step, label | input/change; read value (string, including numeric fields) |
| ha-select | options [{value,label}], value | selected; detail.value, parent must update value |
| ha-switch / ha-checkbox | checked (boolean) | change; read checked |
| ha-slider | value, min, max, step | input/change; value is numeric |
| ha-button | slotted text | click |
| ha-expansion-panel | header, expanded | expanded-changed |
| ha-dialog | open, headerTitle, footer slot | closed; parent clears open |
| ha-selector | hass, selector, value, label | value-changed; detail.value; parent updates value |

Real interactions can produce synthetic events (isTrusted=false). Do not filter
on isTrusted. Preserve false, zero and empty versus unset. Suppress initialization
feedback and compare normalized values before accepting edits. A picker may emit
the same value multiple times for one edit. Keep draft and persistence separate.

## Lazy loading

Mount ha-selector with a real HA context and selector schema. Verified types:
color_rgb, time, text (multiline), number (slider), select, boolean, icon,
entity, file. HA registers the matching implementation on demand; no hardcoded
module paths. Rendering file selector does not justify uploading local imports;
retain local file input for import/export. Named color picker is not a general
CSS color parser. Use RGB selector and raw CSS text as complementary controls;
preserve alpha and CSS variables. HS wheel was not registered at the initial
panel route and standalone loading was not established.

## Layout and routing

Registered on reference frontend: ha-card, ha-alert, ha-settings-row,
ha-top-app-bar-fixed, ha-tab-group, ha-tab, ha-list-base, ha-list-nav,
ha-list-item-button, ha-icon-button, ha-dropdown, ha-dropdown-item,
ha-menu-button, ha-icon-overflow-menu, ha-spinner, ha-data-table,
ha-code-editor, ha-form, ha-input-search, ha-color-picker, ha-entity-picker,
ha-icon-picker, ha-navigation-picker, ha-dialog-header, ha-dialog-footer.
Registration is not equivalent to full behavioral verification.
Native top app bar has navigationIcon slot and uses HA history for back.
Tab-group contract uses panel identity (not just display name); validate
selection wiring during navigation implementation. Direct route
/mha-theme-park/charts loads the existing editor; actual module routing is
future work. CSS mode in ha-code-editor not established; native textarea fallback.

Native pickers can depend on HA context providers; mounting outside the HA
application produced missing localization errors. Do not recreate providers or
define replacement ha-* tags. Prefer feature detection and bounded lazy loading;
use accessible semantic fallbacks when unavailable.

## Reproduction

On Fedora with the isolated lab running:

    MHA_HA_URL=http://127.0.0.1:18136 MHA_TEST_OUTPUT=.lab/native-component-lab/run npx playwright test tests/e2e/native-component-lab.spec.ts --project=chromium

See playwright.config.ts and the existing baseline suite for browser projects.
No production deployment, restart or UI refactor is part of this phase.

## Validation results — 2026-12-07

| Browser (Playwright) | Native controls | Lazy selectors | Dialog and direct route |
| --- | --- | --- | --- |
| Chromium | PASS | PASS | PASS |
| Firefox | PASS | PASS | PASS |
| WebKit | PASS | PASS | PASS |

Final result: 9/9 scenarios passed (3 per engine).
Chromium report: .lab/native-component-lab/final/results.json
Firefox/WebKit report: .lab/native-component-lab/cross-browser/results.json

Initial probe failures concerned test targeting (switch/slider host versus
internal focusable control, dialog wrapper versus slotted content).
Corrected probes use real keyboard/pointer interaction; all final runs passed.
These tests do not validate a migrated MHA editor, older HA versions, or
all browser/device combinations. The registered-only components above still
require behavioral tests when adopted in the next phases.
