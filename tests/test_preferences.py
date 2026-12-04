"""Storage and validation checks with Home Assistant's Python environment."""

import asyncio
import json
from pathlib import Path
import unittest
from unittest.mock import AsyncMock, patch

from custom_components.mha_theme_park.preferences import Preferences, PreferenceStore, RevisionConflict
from custom_components.mha_theme_park.validation import validate_entries

REGISTRY = json.loads((Path(__file__).parents[1] / "custom_components/mha_theme_park/registry.json").read_text())
ENTRIES = {
    "palette.primary@dark": {"value": "transparent", "apply": "frontend"},
    "cards.opacity": {"value": 0, "apply": "dashboards"},
    "shape.cards": {"value": "0px", "apply": "dashboards"},
    "title.visible": {"value": False, "apply": "dashboards"},
    "dialog.blur": {"value": "0px", "apply": "frontend"},
    "native.history": {"value": False, "apply": "frontend"},
}


class ValidationTests(unittest.TestCase):
    """Only the shared schema can produce persisted values."""

    def test_explicit_entries(self):
        self.assertEqual(validate_entries(REGISTRY, ENTRIES), ENTRIES)

    def test_reject_invalid_values(self):
        for key, value in [
            ("palette.primary", "red;display:none"),
            ("palette.primary@missing", "#abc"),
            ("cards.opacity", False),
            ("cards.opacity", float("nan")),
            ("shape.cards", "calc(2px)"),
            ("background.image", "javascript:alert(1)"),
            ("background.image", "//example.org/image"),
            ("background.image", "https://u:p@example.org/image"),
            ("background.image", "https://example.org/x.png\"){}"),
            ("wall.enabled", True),
            ("native.history", True),
            ("dialog.blur", 12),
            ("icons.sidebar", {"lovelace": "<svg>"}),
            ("chart.colors", {"__proto__": "#fff"}),
        ]:
            with self.subTest(key=key, value=value), self.assertRaises(ValueError):
                validate_entries(REGISTRY, {key: {"value": value, "apply": "dashboards"}})
        with self.assertRaises(ValueError):
            validate_entries(REGISTRY, ENTRIES, dashboard=True)


class StoreTests(unittest.IsolatedAsyncioTestCase):
    """Check revision monotonicity, persistence and isolation."""

    async def asyncSetUp(self):
        self.storage = AsyncMock()
        self.storage.async_load.return_value = None
        with patch("custom_components.mha_theme_park.preferences.PreferenceStore", return_value=self.storage):
            self.prefs = Preferences(None, REGISTRY)
        await self.prefs.load()

    async def test_concurrency_and_privacy(self):
        ann = []
        ben = []
        remove_a = self.prefs.subscribe("a", ann.append)
        remove_b = self.prefs.subscribe("b", ben.append)
        results = await asyncio.gather(
            self.prefs.put("a", "personal", "", 0, ENTRIES),
            self.prefs.put("a", "personal", "", 0, {"palette.primary": {"value": "#000", "apply": "frontend"}}),
            return_exceptions=True,
        )
        self.assertIsInstance(results[1], RevisionConflict)
        self.assertEqual(len(ann), 1)
        self.assertFalse(ben)
        self.assertFalse(self.prefs.snapshot("b")["documents"])
        await self.prefs.put("a", "shared", "", 0, ENTRIES)
        self.assertEqual(ben[0]["documents"][0]["owner"], "shared")
        self.assertNotIn("user", ben[0])
        remove_a()
        remove_b()
        self.assertFalse(self.prefs.listeners)

    async def test_reset_and_restart(self):
        await self.prefs.put("a", "personal", "", 0, ENTRIES)
        await self.prefs.reset_all("a", "personal", {"": 1})
        with self.assertRaises(RevisionConflict):
            await self.prefs.put("a", "personal", "", 1, ENTRIES)
        await self.prefs.enable("a", 0, False)
        self.storage.async_load.return_value = self.storage.async_save.await_args.args[0]
        with patch("custom_components.mha_theme_park.preferences.PreferenceStore", return_value=self.storage):
            restarted = Preferences(None, REGISTRY)
        await restarted.load()
        self.assertFalse(restarted.snapshot("a")["enabled"])
        self.assertEqual(restarted.snapshot("a")["documents"][0]["revision"], 2)
        self.assertEqual(restarted.snapshot("a")["documents"][0]["entries"], {})

    async def test_failed_disk_write_is_not_published(self):
        self.storage.async_save.side_effect = OSError("fixture")
        listener = unittest.mock.Mock()
        self.prefs.subscribe("a", listener)
        with self.assertRaises(OSError):
            await self.prefs.put("a", "personal", "", 0, ENTRIES)
        self.assertFalse(self.prefs.snapshot("a")["documents"])
        listener.assert_not_called()
        await self.prefs.close()
        self.assertFalse(self.prefs.snapshot("a")["available"])
        self.assertFalse(self.prefs.listeners)

    async def test_migration(self):
        store = object.__new__(PreferenceStore)
        migrated = await store._async_migrate_func(1, 1, {
            "shared": {"test": {"revision": 4, "entries": {"shape.cards": "0px"}}},
            "users": {},
        })
        self.assertEqual(migrated["shared"]["test"]["entries"]["shape.cards"], {"value": "0px", "apply": "dashboards"})
