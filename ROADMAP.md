# Coverage and roadmap

[Français](ROADMAP.fr.md)

This is the scope of the 0.1.0-beta.15 candidate. Implemented does not mean
verified on every HA release or client; see [testing](docs/testing.md).

| Area | Implemented scope |
| --- | --- |
| Bootstrap | Native Config Flow, sidebar panel, inert default installation |
| Preferences | Sparse device-local overrides, light/dark values, autosave, module suspension, reset and migration |
| Palette and shapes | Native tokens, contextual previews, presets, typed colors, radii and surface controls |
| Cards and tiles | Opacity, blur, shadow, borders, Native/OneUI/Material tile sliders |
| Sidebar and header | Position, floating surfaces, tabs, grouped native actions and frame |
| Native pages | Activity, History, calendar, tasks, media, settings and alerts |
| Charts and gauges | Compatible native series, configurable aggregation, graphical families and native fallbacks |
| Animations | Sidebar/settings icon motion, live activity transitions, reduced motion |
| Screensaver | Idle delay, 15 ClockFaces, backgrounds, weather, OLED movement |
| Transfer and diagnostics | JSON presets, compatible YAML variables, local safe mode, recovery |

## Next steps

- Expand browser and physical Companion device coverage.
- Validate additional native and third-party card families with reproducible fixtures.
- Measure large Recorder histories, accessibility and lower-powered hardware.
- Retest future HA frontend releases before advertising compatibility.
- Publish only after owner approval; HACS catalog acceptance is a separate process.
