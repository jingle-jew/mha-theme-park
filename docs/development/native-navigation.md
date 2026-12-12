# Phase 3.3 — Native Navigation

> Historical development report (pre-public beta). Earlier editor layouts, server scopes, dashboard trials and validation results are not current release claims. See [current architecture](../architecture.md) and [current testing](../testing.md).

The editor now uses HA's native top app bar, list navigation, list item buttons,
cards, icon button and scope button when available. The landing page groups
the 12 modules and 3 tools into Appearance, Interface, Visualization and Tools.
HTML fallback remains available through the capability layer.

Every module has a direct route under /mha-theme-park. The tool routes are
/scope, /transfer and /diagnostics (with portee and diagnostic aliases).
Unknown routes display the landing page. Normal links use HA navigation,
modified clicks retain browser behavior, and the query string is preserved.
The explicit return button leads to the landing page even after direct entry.
Browser back/forward and reload use the URL as the source of truth.
The former dashboard preview session has been removed: saved preferences apply automatically, and dashboards are reached through normal navigation.

The existing preference registry, module drafts, save/cancel behavior,
settings and previews are unchanged. Valid drafts survive navigation within
the session; unsaved drafts are not promised across a full reload. Existing
invalid-field display behavior is unchanged. Modules and specialized tools
will migrate to the foundation in subsequent phases.

## Validation

Reference: isolated official HA Core 2026.12.0 / frontend 20261125.4.
TypeScript and build passed; 45/45 unit tests including 3 navigation tests.
9/9 navigation browser scenarios across Chromium, Firefox and WebKit:
grouped native home, history/direct routes, draft preservation without
preference writes, mobile viewport and recovery query. These ran before the
final heading-order correction. After that correction 3/3 targeted editor
regressions passed on Chromium (inherited RGB, shape presets, preview/save/
cancel/reload/reset and accessibility); 2/2 visual module tests also passed
(More-info aggregation and native chart/gauge variants). The full beta suite
and real mobile devices have not been tested in this phase.

The initial lab asset copy preserved incompatible SELinux labels and caused
HTTP 403; corrected only the lab asset labels, with no restart. A Node JSON
import issue in the regression test helper was corrected by keeping its
route-label mapping independent of the frontend registry. The accessibility
test detected skipped heading levels after replacing the old page title;
heading order was corrected and the targeted test passed.

Reports under .lab/native-ui-navigation/: chromium-fixed, cross-browser,
regression-final, visual-regression. Production HA was not changed.
