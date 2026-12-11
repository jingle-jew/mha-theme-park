# Technical decisions

[Français](decisions.fr.md)

| Decision | Rationale |
| --- | --- |
| Additional frontend loaded by the integration | Lovelace continues to manage dashboards and users keep their cards. Config Flow controls installation. |
| Single JSON registry and sparse documents | Python validates the same values as TypeScript. Reset removes the entry. |
| Private HA Store, per-document revisions and draft cancellation (legacy design) | Documents belonged to the current account or an administrator-managed shared profile. Conflicts preserved the draft and required reloading its base. See the current [local-only architecture](architecture.md). |
| In-place chart adaptation | Cards and History retain their ECharts instance and native tools. Chart styles apply to compatible series. |
| Gauge geometry inside the existing component | HA retains thresholds, units, values, actions, error states and clicks. |
| Presentation of Home Assistant Activity and History pages | A local stylesheet adapts the timeline, filters and chart groups on existing routes. HA retains loading, data and actions. |
| Modal screensaver and per-browser account | A foreground surface consumes the entire wake gesture. Local data remains separate by origin and account. |
| Documentation and development languages | English is the primary documentation and code language; French documentation is retained. |
| Two ZIPs containing the same integration files | Manual installation expects `custom_components/mha_theme_park`. HACS and Marketplace extract the release archive directly into the integration directory. |

## Provenance and licenses

Original Home Assistant sources are used to verify interfaces. Core versions 2026.11.3 and 2026.12.0 correspond to frontend tags 20261028.8 and 20261125.4, respectively. CSS variable names, DOM elements and network commands come from these sources. Preference handling, CSS rules, geometry and panel composition were developed in this repository. [Core 2026.11.3](https://github.com/home-assistant/core/tree/2026.11.3), [Core 2026.12.0](https://github.com/home-assistant/core/tree/2026.12.0), [Frontend 20261028.8](https://github.com/home-assistant/frontend/tree/20261028.8), [Frontend 20261125.4](https://github.com/home-assistant/frontend/tree/20261125.4)

Lit and its bundled browser modules are BSD-3-Clause licensed. Notices are included in each archive. ECharts comes from the Home Assistant instance's frontend; the integration does not redistribute its library. MDI icons are resolved by HA using their identifiers. The editor does not supply an icon pack. [Lit license](https://github.com/lit/lit/blob/main/LICENSE), [ECharts Apache license](https://github.com/apache/echarts/blob/master/LICENSE), [Material Design Icons license](https://github.com/Templarian/MaterialDesign/blob/master/LICENSE)

Development tools Vite and Vitest declare MIT, TypeScript and Playwright Apache-2.0, axe-core/playwright MPL-2.0, and PNGJS MIT. They are not distributed in the integration archive. Exact versions and transitive dependencies are in `package-lock.json`. MHA Theme Park is licensed under [MIT](../LICENSE). The test-only @lit-labs/virtualizer uses BSD-3-Clause.
