"""Authenticated MHA Theme Park commands."""

from functools import wraps

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.util.hass_dict import HassKey

from .const import DOMAIN
from .preferences import Preferences

PREFERENCES: HassKey[Preferences] = HassKey(DOMAIN)


def _store_required(handler):
    @wraps(handler)
    def wrapped(hass, connection, msg):
        store = hass.data.get(PREFERENCES)
        if store is None:
            connection.send_error(msg["id"], "unavailable", "MHA Theme Park is unavailable")
            return None
        return handler(store, connection, msg)

    return wrapped


@websocket_api.websocket_command({"type": f"{DOMAIN}/get"})
@callback
@_store_required
def ws_get(store, connection, msg):
    """Read the visible snapshot."""
    connection.send_result(msg["id"], store.snapshot(connection.user.id))


def register(hass: HomeAssistant) -> None:
    """Expose the historical store for read-only client migration."""
    for command in (ws_get,):
        websocket_api.async_register_command(hass, command)
