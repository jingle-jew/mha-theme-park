"""Serve the optional MHA Theme Park frontend layer."""

from functools import partial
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
from .const import DOMAIN, PANEL_PATH
from .preferences import Preferences

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
ROOT = Path(__file__).parent
ASSETS: HassKey[str] = HassKey("mha_theme_park.assets")


def _read_package() -> tuple[str, dict]:
    if not (ROOT / "frontend" / "mha-theme-park.js").is_file():
        raise ConfigEntryError("MHA Theme Park frontend assets are missing. Install the built ZIP.")
    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    registry = json.loads((ROOT / "registry.json").read_text(encoding="utf-8"))
    return manifest["version"], registry


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register the WebSocket API even when the config entry is reloaded."""
    websocket.register(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Load preferences and publish the versioned ES module and panel."""
    version, registry = await hass.async_add_executor_job(_read_package)
    store = Preferences(hass, registry)
    await store.load()
    if ASSETS not in hass.data:
        path = f"/mha_theme_park/{version}"
        await hass.http.async_register_static_paths([StaticPathConfig(path, str(ROOT / "frontend"), False)])
        hass.data[ASSETS] = f"{path}/mha-theme-park.js"
    url = hass.data[ASSETS]
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL_PATH,
        webcomponent_name="mha-theme-park-panel",
        sidebar_title="MHA Theme Park",
        sidebar_icon="mdi:tune-variant",
        module_url=url,
        config_panel_domain="mha_theme_park",
    )
    hass.data[websocket.PREFERENCES] = store
    frontend.add_extra_js_url(hass, url)
    entry.async_on_unload(partial(frontend.remove_extra_js_url, hass, url))
    entry.async_on_unload(partial(frontend.async_remove_panel, hass, PANEL_PATH))
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Remove effects in connected clients before withdrawing the panel."""
    if (store := hass.data.pop(websocket.PREFERENCES, None)) is not None:
        await store.close()
    return True
