"""Serve the optional MHA Theme Park frontend layer."""

from functools import partial
from hashlib import sha256
import json
from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.typing import ConfigType
from homeassistant.util.hass_dict import HassKey

from . import websocket
from .const import DOMAIN, NAME, PANEL_PATH
from .preferences import Preferences

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
ROOT = Path(__file__).parent
ASSETS: HassKey[set[str]] = HassKey("mha_theme_park.assets")


def _read_package() -> tuple[str, dict, str]:
    if not (ROOT / "frontend" / "mha-theme-park.js").is_file():
        raise ConfigEntryError("MHA Theme Park frontend assets are missing. Install the built ZIP.")
    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    registry = json.loads((ROOT / "registry.json").read_text(encoding="utf-8"))
    fingerprint = sha256((ROOT / "frontend" / "mha-theme-park.js").read_bytes()).hexdigest()[:16]
    return manifest["version"], registry, fingerprint


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register the WebSocket API even when the config entry is reloaded."""
    websocket.register(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Load preferences and publish the versioned ES module and panel."""
    version, registry, fingerprint = await hass.async_add_executor_job(_read_package)
    store = Preferences(hass, registry)
    await store.load()
    # The build fingerprint belongs to the directory, not a query string.
    # Vite chunks import the entry module via a relative URL: all imports
    # must share exactly the same module identity.
    path = f"/mha_theme_park/{version}-{fingerprint}"
    registered = hass.data.setdefault(ASSETS, set())
    if path not in registered:
        await hass.http.async_register_static_paths([StaticPathConfig(path, str(ROOT / "frontend"), False)])
        registered.add(path)
    url = f"{path}/mha-theme-park.js"
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL_PATH,
        webcomponent_name="mha-theme-park-panel",
        sidebar_title=NAME,
        sidebar_icon="mdi:tune-variant",
        module_url=url,
        config_panel_domain="mha_theme_park",
        handle_safe_area=True,
    )
    hass.data[websocket.PREFERENCES] = store
    frontend.add_extra_js_url(hass, url)
    entry.async_on_unload(partial(frontend.remove_extra_js_url, hass, url))
    entry.async_on_unload(partial(frontend.async_remove_panel, hass, PANEL_PATH))
    # Refresh the former default title, but never overwrite a custom name.
    if entry.title == "MHA Theme Park":
        hass.config_entries.async_update_entry(entry, title=NAME)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Remove effects in connected clients before withdrawing the panel."""
    if (store := hass.data.pop(websocket.PREFERENCES, None)) is not None:
        await store.close()
    return True
