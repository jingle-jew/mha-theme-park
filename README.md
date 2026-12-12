# MHA Theme Park

[Français](README.fr.md)

![MHA Theme Park](brand/logo.png)

**Customize Home Assistant itself, not a replacement dashboard.** MHA Theme Park adds a native-style customization studio to Home Assistant. Keep your existing dashboards, cards and theme. Adjust only the appearance you choose, and suspend each module independently. No Lovelace YAML rewrite is required.

Public beta candidate `0.1.0-beta.15` targets Home Assistant 2026.12.2, with earlier coverage on 2026.11.3 and 2026.12.0. Tested components and limitations are documented in [Compatibility](docs/compatibility.md) and the [coverage matrix](ROADMAP.md).

## Install the beta

On a test instance, open the manual ZIP `mha-theme-park-0.1.0-beta.15-manual.zip` and extract its `custom_components/mha_theme_park` directory into the Home Assistant configuration directory. To update the beta, replace the previous version's directory and restart Home Assistant. The existing integration entry and saved preferences are reused.

1. Restart the instance.
2. Open **Settings → Devices & services → Add integration** and select **Theme Park**.
3. Open **Theme Park** in the sidebar. Refresh the tab if the sidebar was already loaded.
4. On the **Theme Park** home page, open the desired module. **Palette** and **Shapes** group colors and corner radii. **Both** applies colors to light and dark modes. Select **Light** or **Dark** to edit one mode at a time.
5. Changes are saved automatically on this device. Contextual demonstrations show the selected styles; open your dashboard normally to see them applied.

The manual ZIP contains the `custom_components` directory. The `mha_theme_park.zip` archive uses the structure expected by HACS and Marketplace. Local distribution uses the manual archive. After a GitHub release is published, HACS users can add this repository as a custom Integration repository. This beta is not yet listed in the default HACS catalog. Catalog availability or installation from a link requires a separate publication. [Marketplace procedure](https://contributors.home-assistant.io/marketplace/guides/releases/)

## Customize this device

MHA automatically saves explicit overrides in this browser, separately for each Home Assistant account and origin. Shared, personal and per-dashboard scopes are no longer available. Dashboard-specific features remain limited to those surfaces; other settings apply throughout the interface. Light and dark values remain separate.

On the first load of the local-only preference model, MHA merges the previous default-dashboard preferences and device preferences using the former precedence rules. Existing server and local data remain intact. Settings specific to other dashboards are not migrated automatically. A local reset does not run the migration again. Use JSON presets to transfer settings to another browser.

Under **Cards → Tile slider style**, choose **Native** for Home Assistant rendering, **OneUI** for a pill-shaped track or **Material** for the segmented track and vertical thumb of Material Design 3. In Material mode, gradient sliders such as color temperature retain their Home Assistant rendering.

Under **Global → Native pages**, enable to-do list styling to round lists, hide their separators and emphasize list creation.

Controls display inherited values: colors, radii, borders, background opacity, blur and shadows from the active HA theme. Unchanged controls reflect observed native values when available; unknown values are not written as overrides. These indications do not create saved overrides. Native values that vary by component or configuration are identified; custom shadows retain their CSS definition in the list.

## Interface and native pages

Use **Global** to configure the floating frame, **Shapes** for dialog backdrop blur and **Header** to group actions. Sidebar buttons follow the button radius setting in Shapes.

Under **Sidebar**, enable the floating sidebar to detach it from the screen edges. Corner radii follow the active theme until customized. Adjust the border thickness, color and shadow. The sidebar title is displayed when the sidebar is expanded, with or without floating mode.

Under **Global → Native pages**, enable Activity, History, task list and calendar styling, floating media player, mobile settings cards, settings icons or collapsible alerts. Mobile settings cards restore rounded groups with margins on the native Settings home page at widths up to 600 px. The floating media player inherits the card surface and shadow. Under **Animations**, enable sidebar/settings icon motion or fading and sliding of new live activities; duration is shared and reduced-motion preferences are respected. Home Assistant remains responsible for filters, data and commands.

Under **Background**, a global color, gradient or image applies to dashboards and native Home Assistant pages. Blur and dimming affect the background layer. Existing global background preferences are kept; dashboard-specific overrides stay local. Suspending or resetting the module restores the native background. Embedded external apps and opaque content such as maps keep their own rendering.

## Charts and gauges

The **Charts** module offers Native, Filled, Vertical bars and Horizontal bars. Independent options control the grid, axes, line, fill and tooltips. The **Gauges** module offers Native, Graduated, Vertical slider and Horizontal slider, plus compatible contextual gauge families such as thermometers and tanks. Gauge sliders are indicators, not entity controls. Incompatible components retain HA rendering. Horizontal transposition disables native horizontal zoom until another style is selected.

Compatible numeric time series can be grouped in both curve and bar styles based on available chart space and duration. The manual interval (5–240 minutes), method (sample mean, minimum, maximum, last value or sum) and spacing (30% by default) are configurable. Sum is only appropriate for additive quantities; temperatures, instantaneous power and cumulative counters should not be summed. Bar timestamps represent the center of their interval. Recorder data is never rewritten. Incompatible or already aggregated series keep native behavior where necessary. Complex series retain their original values.

## Modules, variables and transfers

Changes are saved automatically on this device. Suspending a module retains saved overrides while removing its effects. The **Advanced** module inspects accessible CSS variables and accepts validated overrides; variables associated with a typed setting may redirect to its module.

**Import / export** allows module selection when exporting saved device overrides as JSON. Imports present changes for confirmation before local saving. YAML exports contain only compatible variables, not a complete copy of the active theme; refer to the compatibility report. MHA-specific effects still require the integration.

## Screensaver

Under **Screensaver**, enable the module for this device and select the idle delay, clock, dimming and background. The screensaver covers the entire Home Assistant interface, pausing during Lovelace editing. It consumes the first wake interaction. The module starts suspended on first use. Configuration is local to this account and browser.

Image backgrounds accept a local path, such as `/local/scene.jpg`, or an HTTPS URL. HTTPS images are loaded by the browser from their host. Legacy wall-mode screensaver preferences are migrated; fullscreen, hiding, screen locking and day/night management have been removed.

The ClockFaces gallery offers fifteen clock faces: Classic, Air, Outline, Editorial, Stack, Monolith, Split, Aurora, Dial, Dot, Flip, Orbit, Eclipse, Horizon and Liquid Glass. The palette, two colors, size, opacity, vertical position, date and time format can be customized. Artistic backgrounds are optional; when disabled, the configured screensaver background is used. Classic remains the default clock face. The weather option displays the state and temperature of a selected `weather.*` entity in its native unit without an additional API. Weather disappears if the entity becomes unavailable. OLED protection shifts the clock slightly every minute; it reduces stationary clock content but cannot guarantee prevention of burn-in, especially with static backgrounds.

## Recovery and uninstallation

- Add `?mha_safe=1` to a Home Assistant page URL, or `&mha_safe=1` if it already has query parameters. Suspension remains active in that tab until re-enabled in **Diagnostics**.
- The master switch in **Diagnostics** suspends effects on this device only. Preferences remain available.
- To uninstall, remove **Theme Park** under **Settings → Devices & services**. Remove its directory from `custom_components` and restart the instance.
- To erase settings before uninstalling, reset this device in **Diagnostics**. Uninstallation retains the legacy preferences file for a possible reinstallation. To erase it manually, back it up and remove `.storage/mha_theme_park` while the instance is stopped. Refresh other tabs after uninstalling.

## Support and limitations

This is a beta custom integration. HA frontend internals can change; third-party cards, closed shadow roots and physical Companion devices may differ. Report reproducible issues with HA version, browser and relevant module settings, without tokens, private URLs or personal data. See [Compatibility](docs/compatibility.md), [Roadmap](ROADMAP.md), [Changelog](CHANGELOG.md) and [Contributing](CONTRIBUTING.md).

## Development

With Node.js 22.12 or later and Python 3, run:

```sh
npm ci
npm run check
npm test
npm run package
```

Archives and SHA-256 checksums are in `dist/`. [Isolated testing](docs/testing.md) describes the Home Assistant lab and browsers.

The implementation is original. Dependency redistribution notices are included in the archives. The project is licensed under the [MIT License](LICENSE). See [Technical decisions](docs/decisions.md).
