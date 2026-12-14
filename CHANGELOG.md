# Changelog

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

Experimental gauge development is isolated on `dev`; the public build preserves existing gauge preferences without applying them.
