# Changelog

## Unreleased

- Add opt-in styles for native gauges, automatic entity classification and per-entity exceptions.
- Keep previews visible while scrolling and compact them on phones.
- Extend custom panel headers and notification placement. Phones retain the native actions and omit the desktop header clock.

## 0.3.2

- Adds the official HACS and Hassfest checks for Marketplace catalog submission.
- Verifies that the Marketplace and manual installation ZIPs contain their required runtime files and rebuild reproducibly.
- Validates the integration on Home Assistant 2026.12.3 and documents update and removal.

## 0.3.1

- Includes the phone calendar redesign from 0.3.0.
- Fixes floating native map layout when Home Assistant omits the panel-layout class.
- Provides the HACS release archive with aligned version metadata.

## 0.2.0

Your saved settings carry over from v0.1.1. Floating list containers are optional. On wide screens, the header follows the floating sidebar until you choose a different setting.

### What's new

- **Frame your wallpaper.** In Background, choose Fill or Fit, zoom from 100% to 300%, then drag the preview or use the position controls to keep the part of the image you want in view.
- **Keep a full-width header with a floating sidebar.** Turn off Detached header under Header and tabs. You can also detach the header while keeping the sidebar in its native position.
- **Float native lists on wide screens.** Enable Floating list containers under Global → Native pages to group filters and rows in one panel on pages such as Entities, Devices and Automations. Phones keep their native list controls.

### Other improvements

- Calendar navigation and day cards are easier to use on small screens. The mobile Settings cards option appears only where it applies.
- Home shortcuts and Energy show your chosen background more consistently. The map keeps its controls inside the frame.
- Chips and disabled badges follow the palette more closely. Disabled badges stay inactive.
- **Update all** now lists eligible updates for confirmation and checks eligibility again before installation.

## 0.1.1

- Custom icons in Settings keep the native circle size and label alignment on Home Assistant 2026.11 and 2026.12.
- The integration now includes the updated Theme Park icon.
- Removed the neumorphic shadow presets.
- Added side-by-side screenshots to the English and French READMEs.

## 0.1.0 — first stable release

- Independent dialog surface/background blur and dimming, with text selection preserved during editor updates.
- Native-style customization studio with modular, device-local preferences and autosave.
- Contextual card, tile, palette and chart demonstrations; no separate dashboard trial.
- Floating sidebar, frame, notification drawer and media player, plus native-page styling.
- Compatible chart styles, curve/bar aggregation and appearance controls.
- Icon-only settings motion and synchronized live activity fade/slide.
- Fifteen ClockFaces, local image backgrounds, weather and optional OLED clock movement.
- French and English documentation, MIT license, manual/Marketplace ZIP packaging and validation.
- Custom names and icons for sidebar and Settings destinations, with native icon layouts preserved across supported Home Assistant versions.
- Consistent enabled/disabled module status, corrected native tabbed-page header geometry, and accessible grouped dashboard actions.

Earlier private development iterations used server scopes and wall mode. The current local model retains legacy data for migration, but does not expose these features.

This release follows the 0.1.0-beta.15 candidate. GitHub distribution and inclusion in the default Marketplace catalog are separate steps.

In this release, gauge development was isolated on `dev` and the public build preserved existing gauge preferences without applying them.
