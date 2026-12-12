# Phase 3.5 — Specialized native tools

> Historical development report (pre-public beta). Earlier editor layouts, server scopes, dashboard trials and validation results are not current release claims. See [current architecture](../architecture.md) and [current testing](../testing.md).

Reference: isolated official HA Core 2026.12.0 / frontend 20261125.4.
The Portée, Importer/exporter, Diagnostics and Variables CSS pages now
use the native control foundation, cards, buttons, selectors, checkboxes,
alerts and expandable sections. Confirmations use controlled HA dialogs.
The owner's reset and the global suspension require a confirmation;
the per-profile reset still only changes the draft.

The advanced color dialog uses HA's native RGB selector, opacity slider
(0–255, displayed as a percentage), raw HEX/transparent field, preview
swatch and explicit Apply/Cancel. It preserves all alpha bytes when RGB
changes. The existing quick color input preserves explicit alpha as well.
Opening or canceling the dialog does not write preferences. Applying
edits a draft, not persisted preferences. Native/unresolved inherited
colors remain distinguishable from explicit overrides.

The CSS catalog uses native single-line inputs. Validation, typed mapping
to its originating module, cycle checks, and registry grammar remain
unchanged. The inspected HA CodeMirror language registry contains YAML
and Jinja, not CSS or JSON; avoid forcing unsupported modes.
Pasted JSON uses the native multiline selector. File import deliberately
uses a browser-local file input triggered by a native button: no HA upload
or server-side file storage is needed. Import planning, affected-draft
protection, merge/replace, export formats, and the YAML compatibility
report retain their previous semantics.

## Validation

TypeScript and production build passed. 48/48 Vitest tests passed,
including three new tests covering shorthand, all 256 alpha values,
and invalid syntax. Four specialized Playwright scenarios passed on
each of Chromium, Firefox and WebKit (12/12): scope and canceled reset/
global confirmation, local safe mode, JSON validation and local file
import into drafts, CSS invalid/valid values, RGB alpha preservation
and color Apply/Cancel. Each checks backend preferences before/after.
Reports: .lab/native-ui-tools/chromium and cross-browser.

The full beta suite, older HA versions, real mobile devices, all
advanced selector edge cases, confirmed destructive operations, and
actual browser download UI remain outside the targeted validation.
The native RGB selector uses the browser color chooser; no HA HS wheel
was established. Local semantic fallback remains available. Legacy
stylesheet cleanup is phase 3.6.

Production has not been deployed or restarted.

Three targeted Chromium regression scenarios also passed after migration:
inherited RGB without overrides, editor preview/save/cancel/reset and
accessibility, and non-admin isolation/permissions/concurrent edits.
Total: 48 unit tests and 15 targeted browser executions, all passed.
Regression report: .lab/native-ui-tools/regression/results.json.
