# Compatibility and fallbacks

[Français](compatibility.fr.md)

The beta targets Home Assistant 2026.12.2, with earlier coverage on 2026.11.3 and 2026.12.0. The [test report](testing.md) distinguishes combinations tested on real Core instances, unit tests and physical devices still to be validated.

| Surface | Support condition | Fallback |
| --- | --- | --- |
| Home Assistant Home view (`/home`) | Recognized native Home route and its own `hui-root` | Home exposes its native commands according to account permissions |
| Palette and shapes | Frontend CSS variables and components consuming them | Cards defining their own local token or using a closed DOM retain their own style |
| Cards, controls and fields | `ha-card`, recognized HA fields and controls, public CSS parts or verified selectors | Unrecognized controls retain their rendering. Disabled, invalid and focused field states use HA rules |
| Tabs and header | `hui-root`, exposed toolbar and view configuration. Grouped menu uses `ha-dropdown` | Subviews retain native title and back navigation. Lovelace editor retains its navigation. A tab without an icon retains its name |
| Sidebar buttons | HA links use `ha-list-item-button` | External components drawing their own selection retain their shape |
| Icons | Destination provides a path and a native icon in a recognized list | Reset removes the added icon. External application rows or unknown components retain their icon |
| Lovelace background | A complete MHA background replaces the painting of `hui-view-background` after a type and values are selected | If incomplete, the view, Lovelace and theme backgrounds remain available through the HA cascade |
| Native page background | The global MHA wallpaper also appears behind native page layouts; blur and dimming affect only its layer | Cards and controls keep their surfaces; opaque maps, media and embedded external apps retain native rendering |
| Blur and dimming | Blur acts on the background layer, or behind a surface for card, header or sidebar blur | An opaque surface hides blur behind it. Adjust opacity separately if desired |
| Header background matching the page | Solid background selected in MHA, otherwise the main HA surface color | Images and gradients remain on the page background |
| Floating frame | Home Assistant shell on Home and Lovelace, margin limited to 4% of viewport dimensions with safe areas | Dialogs retain HA placement. Physical device safe areas remain to be tested |
| Dialog blur | Backdrop of a compatible `ha-dialog`, adaptive sheet or modal drawer with `backdrop-filter` | Windows with their own backdrop retain the rendering exposed by their component |
| Activity | Native `/logbook` panel and HA timeline. Events, attribution and filters follow the account's logbook | Native view remains usable if a visual detail changes in another HA version |
| History | Native `/history` panel and active Recorder. Chart groups retain HA units and tools | Incompatible charts retain native rendering |
| Media | Native media browser and player | Player controls and source navigation remain native |
| Activity animations | New live entries with compatible virtualizer, at the top of the list | Native updates when disabled, unsupported or reduced motion is requested |
| Screensaver | Browser with modal dialog support | Screensaver is disabled if modal dialogs are unavailable |
| Recovery and uninstallation | Diagnostics commands, URL parameter and Config Flow removal | After removing the code and restarting, the frontend loads its own resources. Store preferences are retained until explicitly erased |

Shadow DOM and chart adapters rely on internal extension points. Their targets and fallbacks must be retested against new HA versions before expanding the advertised compatibility range.

Inherited editor indications use active HA theme variables and verified native component fallbacks. Opacity corresponds to background alpha without dimming text. Custom CSS shadows and composite filters are displayed as-is, rather than treated as MHA presets. A value depending on a component or configuration remains identified as native. Local styles specific to a card, including card-mod, are not global theme values. A native value outside a MHA setting's limits may be displayed without becoming a valid override.
