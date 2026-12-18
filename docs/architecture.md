# Implemented architecture

[Français](architecture.fr.md)

The Python module registers a single Config Flow, an authenticated read-only migration WebSocket command and a HA `panel_custom` panel. The `frontend.add_extra_js_url` helper loads the ES module after login. Resource URLs include the manifest version. When the integration entry is removed, the server unregisters the panel and URL; clients that are already loaded must refresh.

## Local-only preferences

The registry defines validated values and their intrinsic surfaces. The runtime uses one active document per origin, browser and HA account (local v2 key). Light and dark modes remain separate. Modules without explicit settings start suspended. The master switch, revisions, autosave and resets are local. Tabs on the same origin receive storage events; Web Locks protects concurrent writes when available.

On the first load only, the legacy authenticated `mha_theme_park/get` command reads old documents visible to the current account. Migration flattens explicit overrides from the default dashboard and browser, retaining generic and per-mode values, explicit zero values, icon maps and suspensions. Other dashboards, the old v1 local document and the server Store remain intact for recovery. Server mutation commands are no longer registered. Subsequent loads do not read the Store once the v2 document exists. Resetting preserves an empty v2 document so legacy values are not imported again. If local storage is unavailable, the editor reports an error rather than overwriting data.

Uploaded images remain hosted by Home Assistant through its native API; only their references are local. Pending edits and contextual demonstrations remain in memory. There is no dashboard preview session. Tab recovery mode remains in sessionStorage.

## Frontend application

Recognized CSS roles use a single stylesheet added to the document root, which disappears when all its tokens are removed. The registry and validation constrain injected values. Modes can follow the active theme as it changes.

A lazy-loaded module discovers open shadow DOM roots and new subtrees. It removes observers from unmounted components and unnecessary styles. Adapters target known HA components, check required properties and independently handle styles, dashboard commands, icons, charts, gauges and screensaver effects. The grouped menu uses native `ha-dropdown` and invokes the original command callbacks. The frame adapts the geometry of `home-assistant-main`, `ha-drawer` and `hui-root` on Home and Lovelace. Blur uses the HA dialog backdrop token.

Charts use Home Assistant components and data. Experimental gauge rendering is available only on `dev`; the public build retains saved gauge preferences but excludes them from active values, navigation and preset transfers. The availability flag is defined in `frontend/src/modules/availability.ts`.

## Activity, History and screensaver effects

The two presentation settings target the native `ha-panel-logbook` and `ha-panel-history` panels and recognized descendants. Home Assistant retains navigation, filters, requests, attribution and permissions. Other uses of a chart or timeline retain their normal rendering.

The media player remains native; the floating variant reserves a separate row and inherits card styling. Live activity motion holds visible entries during virtualizer measurement, then fades the new rows and slides existing ones without changing their data or layout.

The screensaver has a standalone controller: all HA routes, a modal dialog, listeners and an idle timer. It releases all resources when disabled and changes neither layout nor theme.

ClockFaces share an SVG engine between thumbnails and the screensaver dialog. The selection model remains independent of the lazy-loaded renderer. Preferences are local, weather data comes from the current HA state, and the dialog timer updates rendering without additional subscriptions or network calls.

## Floating native lists

`native.floatingLists` belongs to Global / Native pages and is opt-in. The `native-lists` adapter styles the `.container` of HA's `hass-tabs-subpage-data-table` layout as one surface, including empty space and the desktop filter pane. It uses the existing card paint, opacity, blur, border, shadow and radius settings, with the floating sidebar gap. The page toolbar and navigation tabs remain outside. Tables in dialogs, bottom sheets and cards are excluded, and other list structures retain native rendering.

The native table owns scrolling, virtual rows, sticky headers and selection. On narrow layouts, the original search node uses the content slot and the complete tools row moves to the native header slot. No controls are cloned; their callbacks remain native. Disabling, suspending or leaving the page restores placements. Responsive cleanup discards a moved row if HA has already replaced its narrow template.
