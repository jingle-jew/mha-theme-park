# Testing

The Theme Park page-width change was checked in a loopback-only Home Assistant Core 2026.12.2 laboratory with Chromium: all 15 pages had a 720 px content column at a 1920 px viewport and a 366 px column at 390 px, without horizontal overflow. A separate Chromium CSS fixture covered widths of 320, 390, 768, 1440 and 1920 px. Type checking, the frontend build and 117 unit tests passed. Physical devices and other browser engines were not checked for this change.

[Français](testing.fr.md)

## 0.2.0 validation

[GitHub Actions on 1bb7da0](https://github.com/jingle-jew/mha-theme-park/actions/runs/50506376512) passed on Core 2026.11.3 and 2026.12.2 with Chromium, Firefox and WebKit. The detached header check measures all four elements in one frame with reduced motion. The original CI failure did not reproduce locally. A deliberate 4 px offset failed as expected. These checks used browsers in laboratories. Physical Companion devices and Safari remain unverified.

## Beta 15 validation — December 11, 2026

E2E fixtures use v2 browser-local preferences and the registry-defined application scopes. Legacy WebSocket write commands are only used to assert rejection.

The full matrix below records checkpoint `4b9bf68`. Subsequent mobile settings cards and interface-wide backgrounds passed nine targeted browser checks on Core 2026.12.2 (frontend 20261125.5), plus 117 unit tests and ten Python tests. This is targeted validation of the updated candidate, not a complete rerun of that matrix. See the final sections below.

| Core | Chromium | Firefox | WebKit | Coverage |
| --- | ---: | ---: | ---: | --- |
| 2026.12.0 | 155 passed | 154 passed, 1 skipped | 154 passed, 1 skipped | Complete suite after corrected reruns |
| 2026.11.3 | 12 passed | 12 passed | 12 passed | Essential scenarios after corrected reruns |

The 499 distinct successful browser/Core combinations include real HA scenarios and isolated DOM fixtures. The touch scenario is Chromium-only. TypeScript checking, 115 Vitest tests, 9 Python tests on each Core, persistence after Core restart on each version, Hassfest, npm audit and reproducible archive checks pass. The final corrected regression group passes 18/18; initial failures and reruns are recorded in the [detailed report](development/public-beta-validation.md), with exact versions and archive hashes.

The complete suite was not rerun after every test correction. The older Core received essential coverage, not a complete matrix. Real Safari and physical Companion devices remain untested. Sections below are historical development snapshots, not the beta 15 matrix.

## Mobile previews and header settings

The sticky preview scenario checks seven active modules at 320, 390 and 1280 px.
On phones the region shrinks when pinned and expands again at the top. The
header scenario checks the native action menu, desktop clock preferences and
landscape phone behavior. Run both against a loopback lab with
`npm run test:e2e -- tests/e2e/sticky-previews.spec.ts tests/e2e/combined-header-tabs.spec.ts`.

## Modular redesign: charts and gauges

More-info fix: the specialized adapter only activates under `ha-more-info-dialog > … > statistics-chart`. It recognizes the min/mean/max band and aggregates the actual minimum or maximum (not the stacked difference), or means according to the selected method. The mean of means is not duration-weighted; last value and sum operate on available means here. The generic History and Lovelace card path is unchanged. The dedicated scenario tests the native dialog and 288 demonstration values temporarily injected into its component, producing six bars over 24 hours with a four-hour interval, in both orientations.

Bar aggregation: 31 TypeScript tests pass, including 288 points over 24 hours reduced to 24 hourly bars for 480 usable pixels. On Core 2026.12.0 lab port 18136, the Chromium scenario for all eight variants passes. An ECharts probe on a native component temporarily supplied with 288 demonstration values verifies 12 automatic bars at 350 px, 96 manual 15-minute bars using maximum, 24 horizontal 60-minute bars, and retention of 288 points in Filled mode. The test does not modify Recorder. This improvement has not yet been retested in Firefox/WebKit.

The registry offers exactly four chart styles (Native, Filled, Vertical bars, Horizontal bars) and family-specific gauge styles. Automatic modes use a thermometer, a battery or the selected graduated scale. Thumbnails are demonstrations, not entity data.

Adapters operate on native `ha-chart-base` and `ha-gauge` components per instance, without replacing Lovelace cards or modifying entities. Charts retain numeric series; gauges retain values, units and bounds. Suspension and override removal restore native methods and styles. Categorical state timelines remain native. Horizontal transposition of simple series temporarily disables HA horizontal zoom; range selection, complex formats and unrecognized formatters retain native rendering.

The permanent `visual-modules.spec.ts` scenario passes on Core 2026.12.0 with Chromium, Firefox and WebKit (the latter in the official Playwright container). It checks the eight styles, a temperature update from 21 to 31 °C, suspension and restoration. More-info and History formatting was probed without covering every surface and interaction. The 29 TypeScript tests, nine Python tests and build pass. Eight targeted Chromium regression scenarios pass after correcting the border fixture and outdated mobile expectations; the dedicated mobile scenario also passes. Earlier validations below are not certification of this redesign.

The lab uses official Home Assistant Core images. It creates its own `.lab/config-PORT` directories, test account and fixtures. HTTP listens on loopback. Lab scripts only accept URLs of the form `http://127.0.0.1:PORT`.

## Reproduce

```sh
npm ci
npm run check
npm test
npm run package
scripts/start-lab.sh installed
node tests/lab/provision.mjs --install
npx playwright install chromium firefox webkit
node tests/lab/persistence.mjs
npm run test:e2e
```

The lab can use Docker with `MHA_CONTAINER_ENGINE=docker`. For the second version, run:

```sh
MHA_HA_VERSION=2026.11.3 MHA_HA_PORT=18124 scripts/start-lab.sh installed
MHA_HA_URL=http://127.0.0.1:18124 node tests/lab/provision.mjs --install
MHA_HA_URL=http://127.0.0.1:18124 node tests/lab/persistence.mjs
MHA_HA_URL=http://127.0.0.1:18124 npm run test:e2e
```

On a fresh Core, restarting also materializes the lab Lovelace dashboard. Tests open that dedicated dashboard.

The official Playwright image `mcr.microsoft.com/playwright:v1.66.0-noble` provides Linux dependencies for Firefox and WebKit. The browser container must be able to reach the lab loopback interface. CI installs these dependencies on Ubuntu.

## Traces and criteria

- The installation scenario removes and reinstalls the lab integration entry. It compares the Entities card pixel by pixel. For the dashboard toolbar, it tolerates minor antialiasing differences on at most 0.05% of pixels. It then verifies native tab navigation.
- Device tests exercise one-time legacy migration, browser isolation, local autosave, theme inheritance, module suspension and local reset.
- Native page tests use Recorder and lab entity states. They check HA filters and charts, temporary preview and style restoration.
- The restart test seeds browser-local preferences once, restarts only the lab container, verifies persisted overrides and checks that the legacy server snapshot is unchanged.
- Playwright screenshots and traces are in `test-results/`. Python tests use Python from the Home Assistant image.
- The package job checks both archives and their integrity. Hassfest validates the manifest, translations and Config Flow.

## Beta 2, December 4, 2026

The manual ZIP was tested on Home Assistant Core 2026.11.3 (frontend 20261028.8) and 2026.12.0 (frontend 20261125.4). The lab uses Playwright 1.61.0 and Linux engines Chromium 149.0.7827.55, Firefox 151.0 and WebKit 26.5. The touch scenario uses Chromium at 390 × 844 px. The editor is checked at 320, 768, 1024 and 1440 px with axe analysis. Companion, screen readers and physical wall tablets remain to be tested.

| Home Assistant Core | Chromium | Firefox | WebKit |
| --- | ---: | ---: | ---: |
| 2026.11.3 | 11 passed | 10 passed | 10 passed |
| 2026.12.0 | 11 passed | 10 passed | 10 passed |

The 62 results include targeted Activity and History scenario runs after adjusting chart-group styles.

Beta tests cover:

- Application frame, header geometry on Home and Lovelace, and restoration after reset.
- Selected sidebar link radius, selection background and explicit zero value.
- Keyboard opening and closing of the header menu, then invoking the native edit command.
- Sensor dialog backdrop blur, including explicit zero while open.
- Recorder event in Activity, chart in History and availability of native controls after restoration.
- Gauges on lab HA cards, Lovelace editing and navigation, first wake gesture, absence of sensor wake and screensaver disablement.

Nine TypeScript tests and six Python tests pass. Python tests and post-restart persistence checks use both Core versions. Hassfest validates the integration. Both ZIPs contain the same 22 files under expected installation paths. Integrity checks and SHA-256 checksums pass. A second build in an independent directory produced byte-identical archives.

## Lab measurements

### Beta 13, December 4, 2026

On Core 2026.12.0 (frontend 20261125.4), inherited RGB colors from a native theme appear in swatches and field indications. The scenario checks primary and accent colors, theme change and absence of saved overrides. It passes with Playwright 1.61.0 under Chromium 149.0.7827.55 and Firefox 151.0. The preview, cancellation, save and reset flow passes under Chromium. Seven TypeScript tests and type checking pass.

WebKit cannot launch on this host because system dependencies are missing (`libicu74`, `libjpeg-turbo8`, `libwoff1`, `gstreamer1.0-libav`). No physical Safari or Companion result is claimed for this fix.

On an empty installation, the browser downloads the MHA bootstrap module for the observed dashboard. It is approximately 27.8 kB, or 8.5 kB with gzip. The editor and adapters load on demand. Visual comparison checks the Entities card pixel by pixel and tolerates small antialiasing differences in the toolbar.

After applying and removing effects on the lab dashboard, the scenario checks that observer counts return to idle and MHA stylesheets are removed. Long-term consumption, large installations and tablet performance remain to be measured.

## Beta 14, December 4, 2026

Six targeted scenarios pass on Core 2026.12.0 (frontend 20261125.4) with Playwright 1.61.0: three in Chromium 149.0.7827.55 and three in Firefox 151.0. They cover inherited RGB colors, radii, borders, blur, background-alpha opacity, custom CSS shadows and theme changes. The shared profile also supplies explicit `0`, `false` and `transparent` values; a personal override is saved then removed to verify inheritance. Simply viewing settings leaves the personal document empty.

Preview, cancellation, save and reset pass with axe accessibility checks on both engines, after correcting contrast for two selected labels. Tested widths are 320, 768, 1024 and 1440 px. Seven TypeScript tests, type checking and archive builds pass. WebKit remains unavailable on this host because of the dependencies mentioned above; no physical Companion device was tested for this change.

## Tile card sliders

The isolated lab uses Home Assistant Core 2026.11.3 (frontend 20261028.8) and 2026.12.0 (frontend 20261125.4). Linux browsers are Chromium 149.0.7827.55, Firefox 151.0 and WebKit 26.5, running in the Playwright 1.61.0 Noble image.

The scenario uses the native `numeric-input` feature and a real `input_number` in Lovelace. It checks OneUI preview without profile writes, Material track and thumb after saving, keyboard and mouse control, slider-mode fallback and restoration of inherited style after reset. An Entities card slider is the control outside Tile.

The two targeted scenarios (style switching and empty installation) pass across all six Core/browser combinations. Seven TypeScript tests, six Python tests on each Core version and the manual ZIP build also pass.

Testing covers the numeric feature in desktop browsers. Gestures on physical touchscreens and other Tile features such as brightness and cover position remain to be checked on devices.

## Floating frame and native pages

On Core 2026.12.0 and frontend 20261125.4, a local calendar and local to-do list were verified in the isolated lab with Playwright 1.61.0, Chromium 149.0.7827.55, Firefox 151.0 and WebKit 26.5 on Linux. The scenario checks boundaries of the calendar, panels and buttons, no scrolling for a short list, scrolling for a 30-item list and restoration after disabling the frame. Safari on macOS and physical devices remain to be checked.

Optional to-do list styling was verified on the same Core and three browsers. The scenario checks rounded corners, separators, creation-button appearance, selection of another list, dialog opening and native style restoration. Safari on macOS and physical devices remain to be checked.

## Floating sidebar

The isolated lab uses Home Assistant Core 2026.11.3 (frontend 20261028.8) and 2026.12.0 (frontend 20261125.4). Playwright 1.61.0 Linux clients are Chromium 149.0.7827.55, Firefox 151.0 and WebKit 26.5.

At 1280 × 840 px, the scenario checks inherited radius during theme changes, border, shadow, title, sidebar collapse, preview without writes, saving and reset. At 390 × 844 px, it opens the Home Assistant drawer with the floating frame enabled, follows a native link, closes the drawer via outside click and Escape, then verifies title and geometry restoration. The mobile test simulates screen width in a desktop browser. Safari on macOS and physical Companion devices remain to be checked.

Both scenarios and two targeted regressions (empty installation and existing floating frame) pass across all six Core/browser combinations. Type checking, eight TypeScript tests and six Python tests on each Core also pass.

In Chromium, sidebar settings were checked using the keyboard. The editor fits 320, 768, 1024 and 1440 px widths. Axe reports no violations in this section with the native and translucent lab themes.

### Header continuity

On Core 2026.12.0 (frontend 20261125.4), the 390 × 844 mobile scenario checks disabling both frames while retaining 50% header color opacity and 8 px blur. It passes with Playwright 1.61.0 under Chromium 149, Firefox 151 and WebKit 26.5 on Linux. Disappearance of the strip below the header still needs visual verification on a real device.

A lab theme uses distinct page, sidebar and header colors. The scenario checks header continuity and text between Lovelace, Settings, Repairs and Areas. A custom dashboard color retains its border and selects white or black text according to opaque background contrast. The test covers theme restoration after reset and native navigation at 320, 768, 1024 and 1440 px.

All 12 header continuity and mobile drawer tests pass on Core 2026.11.3 (frontend 20261028.8) and 2026.12.0 (frontend 20261125.4) with Playwright 1.61.0 under Chromium 149.0.7827.55, Firefox 151.0 and WebKit 26.5 in the Linux Noble image. Safari on macOS and physical Companion devices remain to be checked.

The navigation test also checks the computed color in the first frame where the Settings header is visible after leaving Lovelace. The restoration test checks that stylesheets and observers return to idle.

### Lovelace-configured backgrounds

With the floating sidebar enabled, the "Same background as page" setting (`header.sameAsPage`), including the inherited value displayed in the editor, produces a fully transparent header: no background or blur filter. The page paints the header and text and icon contrast adapts to content behind it.

The lab visits a view without a custom background and two views configuring an image through native Lovelace settings, using light and dark local fixtures. In transparent mode, native background pixel sampling selects readable black or white text; if the area behind the header mixes light and dark tones or the image cannot be sampled, a soft outline protects text and icon readability. The former tinted strip and the outline triggered solely by image presence were removed; "Same background as page" takes precedence even if a header color remains saved.

When "Same background as page" is disabled, `header.color` (with `header.opacity`) creates a full-width strip extended by a thin frame on the other three sides (`::before` + `::after`). The thin frame styles **follow the header**: `::after` color is `frame.border ?? strip` (the `header.color` and `header.opacity` color, as in `::before`), including opacity; `header.blur` applies to both `::before` (the strip) and `::after`, with the latter **restricted by `clip-path` to the frame ring only** to avoid blurring the entire screen; `frame.border` remains the frame's own color. The thin `::after` frame is no longer fixed at 5 px: it **follows the gap between the floating sidebar and the screen/floating frame edge** (`--mha-sidebar-gap`). The frame ignores clicks, matches the main floating frame (`frame.enabled`, `frame.margin`, `frame.radius`, `frame.border`), and is excluded in edit mode. The strip/side junction is continuous at corners (same strip and frame color, zero top frame border, radii matching the floating sidebar's `border-radius`: `--mha-sidebar-radius`, `sidebar.radius`, fallback `frame.radius` and `--mha-frame-radius`). At the lower corner on the sidebar side, the outer frame radius equals this radius plus `--mha-sidebar-gap`; the clip path follows the inner arc, coinciding with the sidebar arc. The page background no longer shows through the notch between the rounded sidebar corner and thin frame (mirrored in RTL via `:dir(rtl)`). A distinct transparent color (`transparent`, zero-alpha `#RRGGBBAA`) leaves a transparent framed strip; `header.opacity=0` makes the strip and frame transparent.

The scenario checks light/dark contrast changes, no click interception, frame width, thin frame styles matching the header, strip/side corner junction with and without the main floating frame, no background in the lower sidebar notch (frame radius equals sidebar radius plus 8 px and sampled pixel between arcs), the native 390 × 844 mobile drawer, the transparent case and reset restoration. A separate "returns to idle" scenario checks observer and stylesheet counts return to idle.

Tests were rerun on isolated Core 2026.12.0 (18130) and Core 2026.11.3 (18131) labs with the rebuilt package for "floating sidebar keeps", "native dashboard backgrounds", "returns to idle", "native mobile drawer" and pixel checks of the junction. Chromium and WebKit pass on both Core versions; Firefox is unavailable on this host (sandbox/framebuffer launch failure; Linux Playwright image recommended). Local checks `npm run check`, `npm test`, `npm run package` and `git diff --check` pass. Digital visual comparison (computed styles and pixels) used Chromium. For the lower sidebar corner, "floating sidebar keeps" was rerun on December 5, 2026 on lab 18130 (Core 2026.12.0) in Chromium and WebKit, including the notch pixel check; Firefox still cannot launch on this host (sandbox/framebuffer).

## Brightness behind dialogs

The lab compares panel readings to the computed filter on the backdrop of a real Home Assistant dialog. Test themes cover a filter combining saturation, brightness and blur, and a brightness factor expressed in `px`. The scenario checks preview at 0% without writes, saving, theme changes while the dialog is open, reset and retention of native brightness when only blur is customized.

All 18 targeted runs pass on Core 2026.12.0 (frontend 20261125.4) and 2026.11.3 (frontend 20261028.8), with Playwright 1.61.0 under Chromium 149.0.7827.55, Firefox 151.0 and WebKit 26.5 in the Linux Noble image. Eight TypeScript tests and six Python tests on each Core also pass. Tests use lab themes and desktop browsers. Safari on macOS and physical Companion devices remain to be checked.

Automatic compensation for native dialogs retains the background under the translucent surface and applies brightness around it. The scenario compares brightness at 0% and 100% with surface opacity at 40%. It also checks outline updates on resize, closing via outside click and restoration when the setting is removed. All 24 targeted runs pass on the same Core versions and three engines above. Backdrop pixel verification uses Chromium because Linux headless Firefox and WebKit screenshots do not reproduce the filter even on an unclipped dialog. Native rendering applies to mobile bottom sheets and backdrops with their own color. Safari on macOS still needs visual verification.

## Mobile settings cards and interface-wide backgrounds, December 11, 2026

The isolated lab on port 18147 uses Core 2026.12.0 and frontend 20261125.4. Browser checks use Playwright 1.61.0 in the Linux Noble image: Chromium 149.0.7827.55, Firefox 151.0 and WebKit 26.5.

The targeted scenarios cover opting into mobile settings cards from Global, native navigation, explicit false, module suspension, reset and unchanged desktop geometry. The background preview is measured at 320, 360, 390, 600, 768, 1024 and 1440 px, including gradient, blur and zero dimming without changing saved preferences. The native wallpaper scenario visits Settings, integrations, automations, System, History, Activity, tasks, calendar, media, developer tools and the MHA editor. Pixel checks confirm the wallpaper behind Settings on mobile and desktop and in the calendar content. The tests also exercise gradients, image URLs, blur, dimming, suspension, reset and the existing Lovelace background.

All nine targeted browser scenarios pass across the three engines; the final WebKit wallpaper scenario was rerun after anchoring pixel samples to the visible card margin and accounting for screenshot scale. 117 TypeScript unit tests and 10 Python tests pass, as do type checking and the package build. Synthetic preference tests cover legacy global background normalization, dashboard-local overrides, reset and suspension precedence. Native pages use laboratory data, including empty history/calendar views. Embedded external documents and opaque map/media content retain native rendering. Physical Companion devices, Safari on Apple hardware and other Core versions have not been checked for these changes. No production deployment was performed.


### Latest stable Home Assistant verification before deployment

On December 11, 2026, the owner specified the latest stable Home Assistant release as the development target. Supervisor reported 2026.12.2 as the latest Core version. A new project-owned loopback lab on port 18148 ran Core 2026.12.2 and frontend 20261125.5. All nine targeted Chromium, Firefox and WebKit scenarios passed (Playwright 1.61.0, Linux Noble image, three workers), along with all ten Python tests. Browser preferences stayed local to each isolated context. Physical Companion devices remain unverified.

After the owner's deployment authorization, the package was installed on Core 2026.12.2. The native configuration check passed, Core restarted, the integration was loaded, and no MHA integration log entries were reported. Read-only verification confirmed all 20 installed files and seven served frontend assets matched the package; the legacy store was unchanged and an integration backup was retained. No feature tests or preference changes were performed on production.

### First public push preparation

The official latest stable Core release was verified as 2026.12.2 through GitHub before publication. The default laboratory and CI now target 2026.12.2; CI retains the older 2026.11.3 compatibility job. Type checking, all 117 unit tests and the package build passed again. The rebuilt installation archives are:

| Archive | Bytes | SHA-256 |
| --- | ---: | --- |
| `mha-theme-park-0.1.0-beta.15-manual.zip` | 156179 | `f8c83aaa135059a515736ddd5e2bc1ac563a132f550e71ee0f5d77d68fabfcf3` |
| `mha_theme_park.zip` | 154859 | `0ef89d6af34e43559f8d2dfc75a4e7d9dc0cfa627d3d63bbcc25971cd65ad077` |

## Sidebar wallpaper and native header scrolling — December 11, 2026

The application shell paints an explicitly selected Theme Park wallpaper behind both the page and floating sidebar, within the optional frame. The Lovelace background component retains its configuration but does not paint the same explicit wallpaper a second time. This avoids duplicate dimming with transparent colors. Removing or suspending the overrides restores native backgrounds. The Map page keeps its existing extension beneath the sidebar.

Native single-pane scroll layouts can reveal content beneath the toolbar when header opacity, a translucent color or blur is explicitly configured. Padding preserves the initial content position; the native scroller and toolbar actions remain in place. Split panes, non-scrolling subpages, embedded external documents and dialogs keep their native scrolling behavior.

The regression scenarios use the loopback-only Core 2026.12.2 laboratory (frontend 20261125.5), Playwright 1.61.0, Chromium 149.0.7827.55, Firefox 151.0 and WebKit 26.5 on Linux. They compare wallpaper pixels on Home, Lovelace, Settings and the editor, with both sidebar positions and frame states; exercise opacity at 0/50/100%; and use a temporary striped demonstration surface to check content scrolling beneath native headers at 390 and 1280 px. Rendered blur is measured in Chromium. Firefox and the portable WebKit renderer also fail to blur a standalone HTML control in this environment, so their checks validate filter values, transparency and content visibility, not rendered blur. WebKit uses the cached Playwright bundle with libraries copied from its official Noble image into a temporary directory, without changing system libraries. Safari on macOS and physical Companion devices remain untested.

Validation: 12 distinct targeted browser scenarios pass after corrected reruns (four per engine), plus ten Chromium regression scenarios, 117 unit tests, type checking and the archive build. The initial scrolling-content test reproduced the missing underlap. Later fixture corrections avoid sampling toolbar text and retry a temporarily detached WebKit header; a run interrupted by the lab integration reload was repeated after readiness checks. This is targeted coverage, not a complete rerun of the earlier beta matrix.

After the owner authorized deployment of this fix, the package was installed on Core 2026.12.2 with a retained integration backup. All backend files were unchanged, so only the Theme Park config entry was reloaded. The native configuration check passed; the integration was loaded with no MHA system-log entries. Read-only checks matched all 20 installed files and seven HTTP-served frontend assets to the validated package and confirmed unchanged legacy storage. Browser preferences were not changed. Clients must refresh the interface; physical Safari rendering remains unverified.

## Public candidate stabilization — December 11, 2026

The final stabilization checks use the loopback-only Core 2026.12.2 laboratory on port 18148 (frontend 20261125.5). The official latest stable Core release was rechecked as 2026.12.2. Type checking, all 121 unit tests, the frontend build, both installation archive checks and SHA-256 verification pass.

All 30 targeted browser scenarios pass, ten per engine: dialog filter inheritance, translucent dialog brightness, independent surface/background blur, sidebar title edits with forced renders, settled sidebar/header geometry, native control interactions, disabled fallbacks, native and fallback text selection/replacements, and independent module/device resets. Text checks cover selection ranges, insertion in the middle, complete deletion and external value replacement; the sidebar scenario also verifies autosave and reset. Geometry assertions retain their original tolerances. Reset tests accept both supported interface languages.

Pixel checks for actual backdrop blur run on Chromium; Linux headless Firefox and WebKit validate computed filters, transparency and unaffected content instead. Local WebKit uses the existing portable Playwright launcher and temporary Noble libraries without changing system libraries. An initial local run could not load copied assets because of SELinux labels; labels were restored to the laboratory context and the lab integration was reloaded before repeating validation. The default WebKit launch also lacked host dependencies, so its application tests were repeated with the portable launcher. These environment failures are not counted as passing tests. Physical Companion devices and Safari on Apple hardware remain unverified.

The complete CI matrix separately covers Core 2026.11.3 and 2026.12.2 with Chromium, Firefox and WebKit, plus Hassfest, Python preference tests, packaging and Chromium persistence checks. At the time of this stabilization only `dev` exposed gauges. No release or production deployment is part of this stabilization.

The full CI matrix exposed one older combined-effects assertion that still expected dialog surface blur to stack with backdrop blur. The combined dashboard test now checks the independent 8px surface and 12px backdrop explicitly, and also verifies that removing backdrop blur retains the 8px surface blur. This additional combined scenario passes on Chromium, Firefox and WebKit in the 2026.12.2 lab, bringing targeted coverage to 33 passing cases. No tolerance or timeout was increased.


## CI networking and confirmation synchronization — December 12, 2026

The documentation-only runs `48978270238` (`main`) and `48978272807` (`dev`) failed in WebKit. Their traces include `Network process crashed`; the old Playwright 1.61.0 Linux bundle contains libsoup 3.6.5. This matches the upstream networking defect tracked in [Playwright #42803](https://github.com/microsoft/playwright/issues/42803), fixed in libsoup 3.6.6 and included in Playwright releases from 1.64 onward.

The test toolchain now pins Playwright and playwright-core to 1.66.0. Installed browsers are Chromium 160.0.8195.19, Firefox 162.0 and WebKit 27.2. Both Linux WebKit bundles contain libsoup 3.6.6. The Linux WebKit CI jobs verify the bundled library before starting the laboratory, so a missing or older network library fails with an explicit diagnostic.

The isolated update-all test now waits for both the click and the completion of each confirmation response. The cancel path must still make no service call; accepting must still make exactly one eligible native update request. No assertions were removed, no retry was added, and timeouts and geometry/pixel tolerances are unchanged. Historical results above retain their original browser versions.

Local validation on the loopback-only Core 2026.12.2 laboratory passes all five targeted scenarios: dialog brightness, calendar settings, module activation/reset, native-page wallpapers, and update confirmation. Type checking, all 121 unit tests, the build, archive integrity and SHA-256 checks pass. These changes affect test tooling and tests; Safari on Apple hardware and physical Companion devices remain unverified.

The confirmation scenario additionally passes ten consecutive runs per engine (30/30 executions across Chromium, Firefox and WebKit), without retries.

### Chromium CSSOM and lifecycle follow-up

The first 1.66.0 matrix passes all Firefox and WebKit jobs on both Core versions without reruns. Chromium 160 serializes `justify-content: flex-end` as `flow-end`; [Chromium's alignment change](https://issues.chromium.org/issues/555299635) defines these as aliases. Alignment checks accept only those two spellings, additionally require flex layout, and retain the existing measured edge/overflow assertions and tolerances. All four affected Chromium scenarios pass locally.

The native Map overview renders nothing when its location-entity snapshot is empty. Its test now waits for the lab's real `zone.home` coordinates and opens Map through HA's native sidebar, including the native `/map/0` default route. Appearance, layout and restoration checks are unchanged. This scenario passes locally on all three engines.

One main/Chromium persistence probe timed out after the lab container restart while the corresponding dev probe passed. The probe now restarts the owned container asynchronously so Node can continue servicing Playwright transport, checks stored data before waiting for its visual effect, and saves state, screenshot and trace artifacts on failure. It still uses the same browser context, never reseeds missing data, verifies the unchanged legacy snapshot, and retains the original CSS wait budget. A separate local diagnostic passed across a real Core restart via HA's native restart service; the local container CLI was unresponsive, so the exact container-restart probe must pass in CI.

Run `49010057028` passes all eight main jobs, and all four container-restart persistence probes pass across main/dev and both Core versions. Dev run `49010060007` exposes one remaining keyboard-test race: its WebKit trace shows the more-info URL still active when the test focuses its keyboard anchor, then HA completes its close and restores focus during Tab. The test now waits for both the native URL cleanup and focus restoration before starting keyboard navigation. Focus, `:focus-visible`, border styling and reversibility assertions remain intact, with unchanged timeouts.

The corrected focus scenario passes five consecutive executions per engine locally (15/15 across Chromium, Firefox and WebKit), without retries. Type checking passes.

### Deterministic statistics input

Run `49013292235` exposes an empty more-info statistics chart on Core 2026.11.3/Chromium: three fallback series remain instead of one aggregated series. The scenario assumed a freshly started Recorder had already produced usable statistics before it supplied its calculation fixtures. The test now supplies the same 288 known samples before the initial aggregation assertion, retaining HA's real min/mean/max series metadata, native chart component and renderer. It still requires exactly one aggregated series, the selected method, the exact six-bucket values and all native restoration checks. No product fallback or calculation code changes.

This scenario passes two consecutive local runs per engine (6/6), and type checking passes. Dev run `49013292139` passes all eight jobs with the preceding focus correction.

Run `49014978319` passes seven main jobs; dev run `49014978247` passes all eight. The remaining main/WebKit 2026.11.3 trace shows the update-all pointer click occurring while its ancestor still has `data-mha-alert-moving`: the footer itself passes Playwright stability checks while the expanding parent still clips its contents. The confirmation test now also waits for that actual expansion to finish. It retains the real animation, real pointer click, native confirmation cancel/accept paths and exact service-call assertions; no retry or timeout increase is introduced.

With the expansion wait, confirmation passes ten consecutive runs per engine locally (30/30), without retries; type checking passes.

### Persistence laboratory readiness

Run `49017797314` fails before the browser suite on Core 2026.11.3/Chromium: its persistence artifact retains the exact browser-local fixture, but the integration never becomes ready after container restart and the page receives a native 404. This does not demonstrate lost browser preferences. The probe previously accepted integration availability without checking completed HA startup or deferred storage writes. Its existing 90-attempt readiness loop now also requires HA state `RUNNING` and verifies, inside the already ownership-checked container, that the integration entry, named dashboard and main view exist on disk. The same assertions still run after the restart, without reseeding or reinstalling anything. Failed readiness reports its last underlying error; CI also saves the lab Core log and container state.

Syntax and type checks pass. The disk predicate returns all three expected flags on the local owned Core 2026.12.2 fixture, whose live WebSocket config reports `RUNNING`. Exact container-restart validation remains a CI check because the local container CLI is unresponsive.

## Floating native list containers — December 18, 2026

Validated the installed candidate on the project-owned loopback laboratory (Core 2026.12.2, frontend 20261125.5), with Playwright 1.66.0 on Linux. The three scenarios in `tests/e2e/floating-lists.spec.ts` pass on Chromium, Firefox and WebKit (nine successful scenario/engine combinations). The final checks were split after a runner process was interrupted; the remaining checks and the corrected virtualizer-scroll test passed separately. WebKit uses the existing isolated library launcher on this Fedora host; physical Safari and Companion devices were not tested.

Coverage includes Marketplace, Entities, Devices, Automations, Scenes, Scripts, Blueprints and exposed voice-assistant entities; wallpaper pixels in the exposed margin; one full-height surface; mobile tools in the native header; search, filters, grouping and selection; 600 synthetic rows through the real native virtualizer; one-item space; 320, 390, 768 and 1280 px viewports; image and native backgrounds; zero opacity/radius/border overrides; dialog/card table exclusions; suspension, disabling and cleanup. Other page structures keep native rendering. The native virtualizer refines its estimated scroll extent while measuring rows, so the test keeps requesting the end until row 599 actually renders; it still requires fewer than 100 rendered rows.

Type checking, 124 frontend unit tests, 11 Python tests inside the Core laboratory, archive integrity and packaging pass. Four Chromium regression scenarios in `native-background.spec.ts` and `mobile-header-scroll.spec.ts` pass, covering wallpaper placement, native page backgrounds and mobile safe areas. Screenshots were inspected on desktop and mobile with solid, image and native backgrounds. These checks do not establish physical-device behavior or compatibility with older HA versions.

### Mobile rollback requested December 18

The owner subsequently requested removal of all mobile changes from this conversation. The list adapter now emits styles only above 870px and excludes phone user agents. The mobile slot/movement controller was removed entirely. The updated mobile regression compares native geometry with floating lists disabled and enabled at 320, 390 and 768px, checks original HA search/tool slots and confirms desktop floating styling returns at 1280px. The desktop bottom alignment regression remains in place.

### Calendar body surface

The existing `native.calendar` setting now adds a single wide-screen surface around the native two-pane body, including the calendar selector, navigation, grid and both creation buttons. It reuses card appearance and sidebar spacing and excludes phones/narrow screens. On the owned Core 2026.12.2 lab, the new geometry/restoration scenario passes on Chromium, Firefox and WebKit at 1133×744 with a floating frame and translucent header. A local calendar was created in the lab to exercise native mutable-calendar controls. The screenshot was visually inspected; TypeScript, 124 unit tests and packaging pass. Physical iPad/Safari remains untested.

### Energy dashboard integration

Energy uses a native `hui-root`, but Theme Park previously recognized only Home/Lovelace roots and routes. Energy now participates in the dashboard appearance rules and receives its own reversible DashboardControls instance for native action grouping. It is recognized as a dashboard route for intrinsic dashboard-scoped preferences without becoming a selectable reference dashboard. The owner explicitly abandoned a proposed large Energy container: the final implementation preserves the original cards and layout and exposes the configured wallpaper through the native view background.

On Core 2026.12.2 in the owned loopback lab, a native Energy dashboard with a synthetic consumption statistic was configured. Chromium, Firefox and WebKit pass the targeted scenario at 1133×744: extended header backdrop blur and frame inset, native action dropdown, wallpaper pixels beside a real HA Energy card, no large content container, and cleanup after resetting preferences. Screenshot visually inspected; TypeScript, 124 unit tests and packaging pass. The fixture enables Energy only in the lab; no production Energy data/configuration is modified. This does not validate real consumption measurements or physical Safari rendering.

### First-paint surface styling and native loading backgrounds

`ShadowWatch` now invokes the CSS callback both when discovering a root and when its native content changes, before queuing the existing frame-batched controller work. `Effects` uses that callback for all surfaces rather than only header hosts. This removes the extra animation-frame deferrals for newly inserted cards, list layouts and sidebar surfaces once saved preferences/adapters are available. Owned stylesheet mutations remain ignored, and observer/controller cleanup is unchanged.

The opaque background in `hass-loading-screen` was not previously covered by the wallpaper adapter. It now inherits the same transparent page-host treatment when background customization is active; native loading controls remain visible. This is tested on real Marketplace by holding its WebSocket results, including batched result frames, checking the transparent loading host and wallpaper pixels while loading remains pending, then releasing responses and verifying normal page content. HA's own route fade is allowed to finish for the exact pixel measurement.

On the owned Core 2026.12.2 lab, Chromium, Firefox and WebKit pass first-animation-frame assertions for card radius, border and blur and loading transparency, as well as mobile-native layout and embedded-table/zero-value/restoration regressions (nine combinations). Marketplace held-loading checks also pass all three engines. Type checking, 124 unit tests and packaging pass. Tests cover navigation and new content with preferences already loaded; they do not establish behavior before Home Assistant loads the Theme Park bootstrap, or physical Safari/Companion rendering.

### Independent sidebar and page headers

The owner requested separation of the floating sidebar title from the page header. Floating page headers now paint a local, rounded backdrop inside their own native header element, inset by the existing sidebar gap. The full-window dashboard backdrop and the measured native header extension behind the sidebar were removed. Title/menu controls stay native, and the sidebar retains its own surface. Header appearance, separators and shadows still use existing preferences; non-floating and phone behavior retain their previous rules.

On the owned Core 2026.12.2 lab, Chromium, Firefox and WebKit pass tests for a real wallpaper gap between sidebar and header on Calendar, Entities, Energy and Lovelace, with the calendar container active. Mobile-native layout and Energy action-grouping regressions also pass all three engines. Chromium passes the updated inherited-header theme tests, native dashboard background/contrast tests and framed/unframed separation test. Pixel checks exclude text/icons and disable the sidebar shadow when measuring exact wallpaper color. TypeScript and 124 unit tests pass. The calendar screenshot was visually inspected. Physical Safari/Companion devices remain unverified.

### Home shortcut backgrounds and floating map container

The Light, Climate, Security and Maintenance panels render `hui-view-background` directly, without the `hui-root` used by Home, Lovelace and Energy. When a Theme Park wallpaper is selected, these panels now leave their native view background transparent so the application wallpaper remains visible. Native cards and view configuration remain intact; suspending Background restores HA's own background.

With the floating sidebar active on wide screens, a native map-strategy dashboard now keeps the map, overview drawer and controls inside one clipped card with the existing 8px gap and card appearance. Its native map bleed is zero, including bottom and RTL sides, so the map no longer extends behind the sidebar. Ordinary embedded map cards and edit mode retain native geometry. Phones and widths below 871px do not receive the container. No preference or HA configuration migration is required.

On the owned Core 2026.12.2 / frontend 20261125.5 laboratory, Chromium, Firefox and WebKit pass checks for the four shortcut backgrounds, module suspension/restoration, map containment and rounded clipping, native overview tab selection, map zoom controls, frame margins, floating-sidebar disabling and narrow-screen restoration. The map with loaded geographic tiles was visually inspected in Chromium. TypeScript, 124 unit tests and package build pass. Physical Safari and Companion devices remain unverified.

### Independent light and dark backgrounds

The Background module supports shared, light and dark overrides for its type,
colors, image, framing and effects. Existing shared settings remain fallbacks.
TypeScript, 143 unit tests, the build and isolated Chromium/Firefox editor
scenarios passed. On the loopback Core 2026.12.3 lab (frontend 20261125.7),
the installed build passed the live light → dark → light switch in Chromium
and Firefox on both a Lovelace dashboard and the native Settings page.
The test uses a solid light background and a dark gradient, checks the shared
fallback and confirms that suspending the module restores native rendering.
The isolated WebKit run could not launch because system libraries were missing.
Physical devices have not been tested.
