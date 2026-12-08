# Private beta coverage

[Français](ROADMAP.fr.md)

Statuses reflect the evidence available for each row. **Tested** means an automated or local check outside the real Home Assistant frontend. **Validated on real Home Assistant** means an observation on the test instance and clients listed in [Testing](docs/testing.md). **Partially compatible** indicates a working capability with a limited scope.

The scope and wall-mode rows describe earlier beta validation, not current feature availability. See the [current architecture](docs/architecture.md) for local-only preferences and [README](README.md) for the screensaver.

| Area | Feature | Status | Scope or verification |
| --- | --- | --- | --- |
| Bootstrap | Config Flow installation, menu and ES module | Validated on real Home Assistant | ZIP installation and panel opening |
| Differential | Empty installation, inheritance, combination and individual removal | Validated on real Home Assistant | Explicit styles and override cleanup |
| Differential | Values `false`, `0`, `0px`, transparent | Validated on real Home Assistant | HA tests cover explicit booleans and zero values. Transparent is covered by registry and engine tests. |
| Palette | Primary, accent, text, backgrounds, cards, borders and states | Implemented | Explicit HA CSS roles |
| Palette | Light and dark, live theme changes | Validated on real Home Assistant | Two-mode model and independent colors |
| Palette | Four palettes in two modes and on-demand generation | Tested | OKLCH variants, contrast checked for several seed families, with draft |
| Shapes | Cards, tiles, buttons, chips, badges and fields | Partially compatible | Targeted components and known tokens |
| Surfaces | Background, opacity, transparency, blur, borders, shadows | Partially compatible | Lovelace cards, sidebar and header |
| Controls | Button, chip and badge variants, active, inactive and hover states | Partially compatible | Native controls exposing the expected attributes and parts |
| Tabs | Inherited, native, underline, pills, hidden | Implemented | Hidden mode and access to other views checked through the Views menu. Visual styles follow the native component. |
| Tabs | Name, icon or both | Partially compatible | Uses the configured icon, retaining the name when absent |
| Title | Show or hide the native dashboard name | Implemented | No Lovelace configuration change |
| Header | Page background, grouped actions and separator | Partially compatible | Native menu with icons and submenus, original actions and Lovelace editing |
| Sidebar | Surface, separators and button radius | Implemented | Shape of buttons and selected background |
| Fields | Inherited, native, Soft, Outline and Filled | Partially compatible | Compatible interiors. Focus, error and disabled states retain native styling. |
| Background | Inherited, solid, gradient, image, dimming and blur | Implemented | Dimming and blur on the background layer |
| Scope (legacy) | Dashboards, frontend, selected dashboards | Validated on real Home Assistant | Resolution by route and setting |
| Scope (legacy) | Shared, shared dashboard, user, user dashboard, device | Validated on real Home Assistant | Resolution tests cover five layers. Lab checks shared writes, personal profiles, device and account isolation. |
| Floating frame | Enablement, margins, radius, border and safe areas | Partially compatible | Home and Lovelace shell, header width and sidebar |
| Dialogs | Adjustable and reversible backdrop blur | Validated on real Home Assistant | Native entity dialog backdrop, including explicit zero |
| Icons | Sidebar and Settings replacement and restoration | Partially compatible | Replacement and restoration checked in sidebar and Settings. Compatible destinations provide a replaceable icon. |
| Activity | Native filters and timeline | Validated on real Home Assistant | Recorded events and entity filter in `/logbook` |
| History | Native panel and charts | Validated on real Home Assistant | Charts and filters in `/history` using Recorder data |
| Wall (legacy) | Device, dashboards, visual fullscreen, menu, header, pause and exit | Validated on real Home Assistant | Hiding, exit, pause and resume after test client reload |
| Wall (legacy) | Screensaver, delay, clock, background, dimming, preview, wake and Wake Lock | Partially compatible | Modal screensaver; legacy binary sensor wake and Wake Lock subject to browser and visibility |
| Wall (legacy) | Native, button or hidden subview back navigation | Validated on real Home Assistant | Button follows Lovelace back navigation, with wall-mode exit access |
| Wall (legacy) | HA source, system, schedule, sun or forced mode | Partially compatible | Local surface colors; account theme unchanged |
| Wall (legacy) | Independent wall dimming and background | Implemented | Reversible layers, dedicated screensaver background |
| Editor | Appearance, Interface, Charts, Scope, Wall and Diagnostics (earlier layout) | Implemented | Visual palettes and shapes, preview and detailed settings |
| Editor | Previews, in-context trial, cancellation and saving | Validated on real Home Assistant | Separate draft, dashboard trial and restoration when reopening the editor |
| Editor | Individual, group, section and complete reset with confirmation | Tested | Legacy owner reset with revision checks |
| Storage (legacy) | Sparse documents, schema, migration, validation, subscriptions and restart | Validated on real Home Assistant | Revisions and overrides return after restart. Migration covered by Python tests. |
| Storage (legacy) | Permissions, isolation and concurrent writes | Validated on real Home Assistant | Two lab accounts and paired writes on the same revision |
| Compatibility | Light, dark and custom theme | Validated on real Home Assistant | See combinations actually tested in Testing |
| Compatibility | Third-party cards, Companion and physical devices | Partially compatible | Fallback available. Hardware validation pending. |
| Security | Typed inputs, master switch, recovery and diagnostics without identifiers | Tested | Authenticated server, tab suspension and diagnostics without data export |
| Performance | Lazy loading, reduced motion, cleanup of effects and observers | Tested | Measurements and results detailed in Testing |
| Distribution | Manual ZIP, HACS and Marketplace ZIP, build, CI and Hassfest | Tested | Local archives. Publication channels require authorization. |
| Distribution | Final license | Blocked | Owner decision required before distribution |

## Proposed next steps

- Test gestures, system sleep and subview back navigation on a physical wall tablet and in Companion, where applicable.
- Expand compatible targets with fixtures for each third-party card or field family.
- Measure large installations, dense histories on modest hardware and screen-reader accessibility.
- Rerun the suite against the next Home Assistant release before expanding the advertised range.
