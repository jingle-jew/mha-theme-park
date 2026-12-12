# Phase 3.7 — Native UI validation

> Historical development report (pre-public beta). Earlier editor layouts, server scopes, dashboard trials and validation results are not current release claims. See [current architecture](../architecture.md) and [current testing](../testing.md).

Candidate: 0.1.0-beta.14, branch refactor/native-ui, following checkpoint
bc53fd0 (phase 3.6). The candidate is not a published release.

## Verification environment

Official Home Assistant Core 2026.12.0 and 2026.11.3, installed from the
manual archive into isolated loopback-only Podman laboratories. Current
reference fixture 18136 and fresh fixtures 18137–18140. Chromium, Firefox
and WebKit through Playwright 1.61.0 (the latter two in the official Linux
browser image). No production instance was modified or restarted.

## Corrections found by the full validation

- An AppleDouble metadata file (._beta.spec.ts) was discovered as a test.
  Playwright now ignores AppleDouble files, without deleting them.
- Provisioning now creates a stable named lab-main storage dashboard.
  The default HA dashboard route is not stable across these releases.
- The wall test passes its dashboard ID into the browser init script
  rather than relying on an unserializable closure.
- Tests interact with HA switches through the keyboard and assert their
  checked state, instead of clicking their covered internal input.
- HA 2026.11.3 native list items have a larger intrinsic minimum width.
  Explicit zero minimum widths and a minmax(0,1fr) grid track keep the
  native home layout within the mobile viewport, without patching
  the native components' shadow roots.
- A slow laboratory can opt into a longer total test timeout via
  MHA_TEST_TIMEOUT. Per-assertion expectations remain unchanged.
- A browser download scenario verifies the JSON and YAML exports and
  confirms that exporting does not alter the saved preference snapshot.

## Results already verified

TypeScript check; 48/48 Vitest tests; 9/9 Python tests on each Core version.
Manual and Marketplace archive creation, matching integration contents,
CRC/SHA-256 and deterministic rebuild. No version bump or publication.

Current HA Chromium: all 47 original browser scenarios passed across the
full run (43 passed, 4 failed) and targeted corrected rerun (4/4 original
failed scenarios, plus the updated mobile layout). The additional native
JSON/YAML download scenario also passed.

Older HA Chromium: all 17 native UI scenarios passed across the original
run (16 passed, 1 mobile overflow) and the corrected mobile rerun.
Current HA Firefox and WebKit: 19/19 native UI and visual scenarios each
in the initial browser runs. Their beta suite setup initially failed
because of the default dashboard route; the beta groups were run again
using lab-main.

Reports: .lab/native-ui-validation/. The final browser totals below
must distinguish initial failures from corrected reruns. Real Safari,
physical mobile devices and releases older than 2026.11.3 remain outside
this laboratory validation.

## Final browser matrix

| Core | Engine | Original scenarios passed after corrected reruns | New download |
| --- | --- | ---: | ---: |
| 2026.12.0 | Chromium | 47/47 | 1/1 |
| 2026.12.0 | Firefox | 46/46 | 1/1 |
| 2026.12.0 | WebKit | 46/46 | 1/1 |
| 2026.11.3 | Chromium | 17/17 native UI scenarios | Not run |

All 159 applicable browser scenario/engine/version combinations succeeded.
The two Chromium-only touch scenarios on Firefox/WebKit were intentionally
skipped (one per engine). Counts are distinct combinations, not cumulative
attempts. The current-version browser suites were run in full, with corrected
targeted reruns, not a second full run after each fix.

The two original beta timeouts per Firefox/WebKit were resolved with targeted
reruns. Firefox accessibility initially detected 2.27:1 contrast on the
inherited Lab appearance theme (translucent card over light background).
The audit now explicitly selects the default HA reference theme and checks
its white card before Axe, without changing custom theme inheritance or
suppressing contrast violations. The full default-theme editor audit passed.
The pre-existing narrow exception for the native HA toolbar role remains.
Actual contrast of arbitrary custom themes is not guaranteed.

The final package was rebuilt after the mobile width correction and verified
again. Manual ZIP: 90,363 bytes, SHA-256
d7ba74b1d024fbbc986e0377fddb5739de4fc00807e75cfaae47b9f5e5073733.
Marketplace ZIP: 89,109 bytes, SHA-256
005e47732a1fa6d09086d1790bb555763aff6f81db5cdbb6261e4d86adb27187.

Final total: 48 TypeScript + 18 Python executions + 159 applicable
browser combinations = 225 successful checks after corrections.
No live Core restart was performed for this phase; persistence is covered
by the backend store restart/migration tests. Four new isolated HA fixtures
remain available on localhost ports 18137–18140. Production remains untouched.
