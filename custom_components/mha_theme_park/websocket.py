"""Authenticated MHA Theme Park commands."""

from functools import wraps

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.util.hass_dict import HassKey

from .const import DOMAIN
from .preferences import Preferences, RevisionConflict
from .validation import valid_dashboard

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


@websocket_api.websocket_command({"type": f"{DOMAIN}/subscribe"})
@callback
@_store_required
def ws_subscribe(store, connection, msg):
    """Stream only shared and own changes."""
    msg_id = msg["id"]
    user = connection.user.id
    connection.subscriptions[msg_id] = store.subscribe(
        user, lambda result: connection.send_event(msg_id, result)
    )
    connection.send_result(msg_id)
    connection.send_event(msg_id, store.snapshot(user))


@websocket_api.websocket_command({
    "type": f"{DOMAIN}/put",
    vol.Required("owner"): vol.In(("shared", "personal")),
    vol.Required("dashboard"): str,
    vol.Required("revision"): vol.All(int, vol.Range(min=0)),
    vol.Required("entries"): dict,
})
@websocket_api.async_response
@_store_required
async def ws_put(store, connection, msg):
    """Write a document using the authenticated user as owner."""
    owner, path = msg["owner"], msg["dashboard"]
    if owner == "shared" and not connection.user.is_admin:
        connection.send_error(msg["id"], "unauthorized", "Shared preferences require an administrator")
        return
    if path and not valid_dashboard(path):
        connection.send_error(msg["id"], "invalid_format", "Invalid dashboard route")
        return
    try:
        result = await store.put(
            connection.user.id, owner, path, msg["revision"], msg["entries"]
        )
    except RevisionConflict:
        connection.send_error(msg["id"], "conflict", "This document changed in another client")
    except ValueError as err:
        connection.send_error(msg["id"], "invalid_format", str(err))
    else:
        connection.send_result(msg["id"], result)


@websocket_api.websocket_command({
    "type": f"{DOMAIN}/enable",
    vol.Required("revision"): vol.All(int, vol.Range(min=0)),
    vol.Required("enabled"): bool,
})
@websocket_api.require_admin
@websocket_api.async_response
@_store_required
async def ws_enable(store, connection, msg):
    """Enable or disable the customization layer for the instance."""
    try:
        result = await store.enable(connection.user.id, msg["revision"], msg["enabled"])
    except RevisionConflict:
        connection.send_error(msg["id"], "conflict", "The global switch changed in another client")
    except ValueError as err:
        connection.send_error(msg["id"], "invalid_format", str(err))
    else:
        connection.send_result(msg["id"], result)


@websocket_api.websocket_command({
    "type": f"{DOMAIN}/reset_all",
    vol.Required("owner"): vol.In(("shared", "personal")),
    vol.Required("revisions"): {str: vol.All(int, vol.Range(min=0))},
})
@websocket_api.async_response
@_store_required
async def ws_reset_all(store, connection, msg):
    """Clear all documents for one authorized owner."""
    owner = msg["owner"]
    if owner == "shared" and not connection.user.is_admin:
        connection.send_error(msg["id"], "unauthorized", "Shared preferences require an administrator")
        return
    try:
        result = await store.reset_all(connection.user.id, owner, msg["revisions"])
    except RevisionConflict:
        connection.send_error(msg["id"], "conflict", "The preferences changed in another client")
    except ValueError as err:
        connection.send_error(msg["id"], "invalid_format", str(err))
    else:
        connection.send_result(msg["id"], result)


def register(hass: HomeAssistant) -> None:
    """Register commands once per Home Assistant process."""
    for command in (ws_get, ws_subscribe, ws_put, ws_enable, ws_reset_all):
        websocket_api.async_register_command(hass, command)
