"""Revisioned preference storage with connection-local visibility."""

from __future__ import annotations

import asyncio
from collections.abc import Callable
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store

from .const import DOMAIN, SCHEMA_VERSION
from .validation import validate_entries


class RevisionConflict(Exception):
    """A document was changed after the client read it."""


class PreferenceStore(Store[dict[str, Any]]):
    """Persist private documents and migrate the original scalar representation."""

    async def _async_migrate_func(
        self, old_major_version: int, old_minor_version: int, old_data: dict
    ) -> dict:
        """Version 1.2 introduced the application property on each setting."""
        if (old_major_version, old_minor_version) != (1, 1):
            raise NotImplementedError
        for owner in [old_data["shared"], *old_data["users"].values()]:
            for document in owner.values():
                document["entries"] = {
                    key: {"value": value, "apply": "dashboards"}
                    for key, value in document["entries"].items()
                }
        return old_data


class Preferences:
    """Store each ownership layer separately and serialize writes."""

    def __init__(self, hass: HomeAssistant, registry: dict) -> None:
        self.store = PreferenceStore(hass, 1, DOMAIN, minor_version=2, private=True)
        self.registry = registry
        self.data: dict[str, Any] = {"shared": {}, "users": {}, "control_revision": 0}
        self.listeners: set[tuple[str, Callable[[dict], None]]] = set()
        self.lock = asyncio.Lock()
        self.active = True

    async def load(self) -> None:
        """Read the last committed state."""
        if (saved := await self.store.async_load()) is not None:
            self.data = saved
            # Drop obsolete keys individually when a registry changes.
            for owner in [self.data["shared"], *self.data["users"].values()]:
                for path, document in owner.items():
                    retained = {}
                    for key, entry in document["entries"].items():
                        try:
                            retained.update(validate_entries(self.registry, {key: entry}, dashboard=bool(path)))
                        except ValueError:
                            continue
                    document["entries"] = retained

    def snapshot(self, user: str) -> dict:
        """Return shared and own documents without any user identifier."""
        return {
            "schema": SCHEMA_VERSION,
            "available": self.active,
            "enabled": self.active and self.data.get("enabled", True),
            "controlRevision": self.data["control_revision"],
            "documents": [
                {"owner": kind, "dashboard": dashboard, **document}
                for kind, owner in (
                    ("shared", self.data["shared"]),
                    ("personal", self.data["users"].get(user, {})),
                )
                for dashboard, document in owner.items()
            ],
        }

    def subscribe(self, user: str, listener: Callable[[dict], None]) -> Callable[[], None]:
        """Publish only data this connection is allowed to read."""
        entry = (user, listener)
        self.listeners.add(entry)
        return lambda: self.listeners.discard(entry)

    def notify(self, target: str | None = None) -> None:
        """Notify shared or personal subscribers."""
        for user, listener in tuple(self.listeners):
            if target is None or target == user:
                listener(self.snapshot(user))

    async def close(self) -> None:
        """Withdraw live effects and reject writes after unload."""
        async with self.lock:
            self.active = False
            self.notify()
            self.listeners.clear()

    async def put(
        self, user: str, kind: str, path: str, revision: int, entries: dict
    ) -> dict:
        """Save staged data before publishing it to readers."""
        entries = validate_entries(self.registry, entries, dashboard=bool(path))
        async with self.lock:
            if not self.active:
                raise ValueError("Integration unavailable")
            old = self.data["shared"] if kind == "shared" else self.data["users"].get(user, {})
            existing = old.get(path, {"revision": 0, "entries": {}})
            if existing["revision"] != revision:
                raise RevisionConflict
            if existing["entries"] == entries:
                return self.snapshot(user)
            if len(old) >= 256 and path not in old:
                raise ValueError("Too many dashboard documents")
            owner = {**old, path: {"revision": revision + 1, "entries": entries}}
            data = (
                {**self.data, "shared": owner}
                if kind == "shared"
                else {**self.data, "users": {**self.data["users"], user: owner}}
            )
            await self.store.async_save(data)
            self.data = data
            self.notify(None if kind == "shared" else user)
            return self.snapshot(user)

    async def reset_all(self, user: str, kind: str, revisions: dict) -> dict:
        """Clear one owner's documents using a compare-and-swap operation."""
        async with self.lock:
            if not self.active:
                raise ValueError("Integration unavailable")
            owner = self.data["shared"] if kind == "shared" else self.data["users"].get(user, {})
            if {path: doc["revision"] for path, doc in owner.items()} != revisions:
                raise RevisionConflict
            empty = {
                path: {"revision": doc["revision"] + 1, "entries": {}}
                if doc["entries"] else doc
                for path, doc in owner.items()
            }
            if empty != owner:
                data = (
                    {**self.data, "shared": empty}
                    if kind == "shared"
                    else {**self.data, "users": {**self.data["users"], user: empty}}
                )
                await self.store.async_save(data)
                self.data = data
                self.notify(None if kind == "shared" else user)
            return self.snapshot(user)

    async def enable(self, user: str, revision: int, enabled: bool) -> dict:
        """Toggle all effects without discarding saved overrides."""
        async with self.lock:
            if not self.active:
                raise ValueError("Integration unavailable")
            if self.data["control_revision"] != revision:
                raise RevisionConflict
            if self.data.get("enabled", True) == enabled:
                return self.snapshot(user)
            data = {**self.data, "control_revision": revision + 1}
            if enabled:
                data.pop("enabled", None)
            else:
                data["enabled"] = False
            await self.store.async_save(data)
            self.data = data
            self.notify()
            return self.snapshot(user)
