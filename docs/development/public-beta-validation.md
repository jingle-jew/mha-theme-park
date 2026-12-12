# Public beta 15 validation

Candidate: `0.1.0-beta.15`, branch `release/0.1.0-beta.15`.

Historical checkpoint: `4b9bf68`, before the mobile settings cards and
interface-wide background updates. Its matrix and archive hashes describe
that checkpoint. See [current validation](../testing.md) for the subsequent
Core 2026.12.2 checks and current archive hashes.
Validation completed on December 11, 2026. This is a locally prepared
candidate; no public push, tag, release, Marketplace submission or production
installation was performed.

## Environment and scope

- Home Assistant Core 2026.12.0, frontend 20261125.4: complete browser suite.
- Home Assistant Core 2026.11.3, frontend 20261028.8: 12 essential scenarios per browser.
- Playwright 1.61.0 in `mcr.microsoft.com/playwright:v1.61.0-noble`:
  Chromium 149.0.7827.55, Firefox 151.0 and WebKit 26.5 on Linux.
- Node.js 22.23.4 for local type checks, Vitest and packaging.
- Project-owned Podman laboratories bound to loopback only: 18142–18144
  and 18146 use Core 2026.12.0; the fresh 18145 lab uses Core 2026.11.3.

The browser suite combines real Home Assistant interactions with isolated
Vite/DOM fixtures. Fixture demonstrations do not establish compatibility
with every chart, gauge, entity or third-party card. Live-data and native
restoration scenarios are reported separately in the underlying tests.

## Final results after corrected reruns

| Core | Chromium | Firefox | WebKit | Coverage |
| --- | ---: | ---: | ---: | --- |
| 2026.12.0 | 155 passed | 154 passed, 1 skipped | 154 passed, 1 skipped | Complete suite |
| 2026.11.3 | 12 passed | 12 passed | 12 passed | Essential scenarios |

These are **499 distinct successful scenario/browser/Core combinations**,
not cumulative attempts. The touch scenario is Chromium-only and is
intentionally skipped once in Firefox and once in WebKit.

The complete initial runs produced 155/155 in Chromium, 151 passed plus
3 failed and 1 skipped in Firefox, and 150 passed plus 4 failed and
1 skipped in WebKit. Corrected scenarios were rerun; the entire suite was
not rerun after every test correction. The final grouped regression run
passed 18/18. The analog-hand scenario also passed twice on each engine
(6/6 executions). No initial failure is counted as a successful test.

The older-Core essential run initially passed 33/36; all three remaining
numeric-slider cases passed after respecting that frontend's native
missing-value behavior. Its coverage includes inert installation, live
inheritance, zero/false values, autosave/reset, account and browser isolation,
legacy migration, module activation, navigation, recovery and numeric tiles.
It is not a complete 2026.11.3 regression matrix.

Additional checks passed:

- TypeScript checking and 115/115 Vitest tests across 20 files.
- 9/9 Python tests on each Core version: 18 successful executions.
- Browser-local persistence across an actual lab Core restart on each version;
  the legacy server snapshot remained unchanged. The 2026.12.0 restart used
  Podman's stop-timeout fallback before passing the post-restart checks.
- Hassfest: one integration, zero invalid integrations, using the same local
  image as the workflow's pinned `5a218c94…a0ffe1` digest.
- npm audit: zero reported vulnerabilities, including development dependencies.
- Local documentation links and patch whitespace checks.
- A pattern-based scan of candidate files and 829 historical Git blobs found
  no recognizable private keys or GitHub/OpenAI/JWT credentials.
- ZIP CRC checks, identical integration contents in both layouts, bundled
  project/dependency notices, and a byte-identical independent rebuild.
- All five laboratories returned HTTP 200 and byte-identical candidate entry
  JavaScript, SHA-256 `96d3d9237721984d4f42c9dd52d521b39e435761d39df63e15518f944e7963e1`.

## Test corrections

- Header geometry polling waits through transiently unmounted native bands;
  pixel colors, distances and tolerances remain unchanged.
- Color-dialog alignment waits for its native entrance animation to settle.
- Hand tests pause the entrance before browser round trips and measure the
  rendered SVG matrix relative to the parent. A minimal WebKit reproduction
  confirmed that CSS reports `none` for a static SVG transform while
  `getCTM()` correctly includes its rotation.
- Focus tests wait for native dialog closure before navigating, use the
  actual Settings sidebar link, and explicitly verify the recovery URL and
  session flag. Empty preferences restore each browser's measured native
  focus behavior, including WebKit's native HA ring.
- Module suspension uses the accessible switch and keyboard interaction,
  asserting its checked state instead of assuming a custom-element tag.
- Numeric-slider tests compare native missing-value semantics before and
  after MHA. The older frontend clamps an absent value to its minimum;
  the newer one omits `aria-valuenow`. Endpoint and handle checks remain.

These final corrections change tests and documentation; they do not alter
the candidate's application bundle.

## Installation archives

Both archives contain the same 20 integration files, including `LICENSE`
and `THIRD_PARTY_NOTICES.txt`.

| Archive | Bytes | SHA-256 |
| --- | ---: | --- |
| `mha-theme-park-0.1.0-beta.15-manual.zip` | 155522 | `920faa2df1a9d46dd35531ceebd5d2dc554e82df4ed30e4b2c95ada91ba7a080` |
| `mha_theme_park.zip` | 154202 | `cc2a1e4a9c6f34e4427028033ae14e8d6536f7148fffb85432493574ba7b05c8` |

## Reproduction and evidence

Start with the [laboratory instructions](../testing.md#reproduce). The final
browser runs used `MHA_TEST_TIMEOUT=90000` and `--trace=off`; continuous
tracing was disabled because it heavily slowed the runner. Assertions and
per-expectation tolerances were retained. Failure screenshots and JSON
reports remain in the ignored `.lab/` directory.

The optional real-ECharts marker check was enabled with
`MHA_ECHARTS_SCRIPT`, pointing to the ECharts distribution in the reference
Home Assistant frontend checkout. It was not skipped in the full matrix.

Authoritative raw report directories:

- `.lab/public-beta15-{chromium,firefox,webkit}/`
- `.lab/public-beta15-regressions-final/`
- `.lab/public-beta15-analog-verified/`
- `.lab/public-beta15-older-smoke/`
- `.lab/public-beta15-older-tile-rerun/`

Physical Companion devices, real Safari, screen readers, arbitrary themes,
third-party cards and large Recorder installations remain outside this
validation. Simulated mobile widths and Android user agents do not confirm
a physical phone fix. GitHub Actions has not run against a public push.
Publication and production deployment still require the owner's authorization.
