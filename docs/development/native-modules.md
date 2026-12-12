# Phase 3.4 — Native module migration

> Historical development report (pre-public beta). Earlier editor layouts, server scopes, dashboard trials and validation results are not current release claims. See [current architecture](../architecture.md) and [current testing](../testing.md).

The shared module composition uses HA cards, settings rows, native buttons,
selects, switches, sliders, inputs, specialized selectors, and expansion
panels through the compatibility foundation. The 12 module routes share
native suspension, footer actions and preview controls. The 11 standard
modules render registry-driven native settings; the advanced CSS catalog
remains a specialized editor for phase 3.5. Existing illustrations and
preview logic remain MHA-owned.

Values and preference keys are unchanged. Inherited choices have a
UI-only nonempty sentinel, mapped to undefined rather than persisted.
Numeric and length text fields use decimal input mode to preserve
invalid raw text, explicit zero, and empty/inherited values separately.
Color uses HA's input with a browser color chooser and a separate
editable raw HEX/transparent field, retaining alpha. The advanced color
editor and specialized CSS workflows remain phase 3.5. Dashboard checkboxes,
wall time and binary sensor selectors use native components. Native
component availability is detected with semantic fallbacks. The registry,
backend, effect adapters, preferences and draft semantics were not rewritten.

## Validation

Official isolated HA Core 2026.12.0 / frontend 20261125.4.
TypeScript, production build and 45/45 Vitest tests passed.
Chromium: 5/5 module/navigation scenarios (including all 12 pages and
a read-only comparison of preferences), 4/7 initial regression scenarios
and 3/3 targeted retries after corrections. The initial failing scenarios
were caused by an asynchronous save assertion, selection of the wrong
lab dashboard, and a duplicate accessible select label. The corrected
tests passed, including inheritance, zero/false, reset, preview,
save/reload, dialog effects and accessibility. The initial new-module
test locator also matched the value and application selects; targeting
the exact field fixed the assertion. Existing tests were adapted to
interact with native dropdowns and slider keyboard controls rather
than HTML select/range methods.

No production deployment, restart, push or new commit of this phase.
Full beta suite, real devices and older HA versions remain to be
validated. Legacy stylesheet cleanup belongs to phase 3.6.

Firefox and WebKit: 4/4 additional module scenarios passed (2 per engine).
Total: 16 browser scenario executions passed across targeted runs,
including corrected reruns, plus 45 unit tests.
