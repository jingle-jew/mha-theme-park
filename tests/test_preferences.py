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
    "dialog.brightness": {"value": 0, "apply": "frontend"},
    "native.history": {"value": False, "apply": "frontend"},
    "sidebar.title": {"value": "Chez nous <3 🏠", "apply": "frontend"},
}


class ValidationTests(unittest.TestCase):
    """Only the shared schema can produce persisted values."""

    def test_explicit_entries(self):
        self.assertEqual(validate_entries(REGISTRY, ENTRIES), ENTRIES)

    def test_icon_packs(self):
        entries = {
            "names.sidebar": {"value": {"map": "Ma carte"}, "apply": "frontend"},
            "names.settings": {"value": {"config/tools": "Outils"}, "apply": "frontend"},
            "icons.sidebar": {"value": {"map": "ios:09-circle-fill"}, "apply": "frontend"},
            "icons.settings": {"value": {"config/tools": "custom_pack:tools-1"}, "apply": "frontend"},
        }
        self.assertEqual(validate_entries(REGISTRY, entries), entries)

    def test_background_scope(self):
        legacy = {
            "module.background.suspended": {"value": False, "apply": "dashboards"},
            "background.kind": {"value": "solid", "apply": "dashboards"},
            "background.color": {"value": "transparent", "apply": "dashboards"},
            "background.dim": {"value": 0, "apply": "dashboards"},
        }
        self.assertEqual(validate_entries(REGISTRY, legacy), {
            key: {**entry, "apply": "frontend"} for key, entry in legacy.items()
        })
        self.assertEqual(validate_entries(REGISTRY, legacy, dashboard=True), legacy)

    def test_advanced_css(self):
        key = "advanced.css.--custom-radius@dark"
        for value in ("#123456", "0", "calc(2px + 3px)", "var(--primary-color)", "rgb(1 2 3 / 50%)", "linear-gradient(90deg, red, blue)"):
            entries = {key: {"value": value, "apply": "frontend"}}
            self.assertEqual(validate_entries(REGISTRY, entries), entries)
        for value in ("url(https://example.org)", "red;display:none", "red!important", "x{}", "/*comment*/", "calc(1px", "expression(1)", "<svg>", "\\75rl(x)", "x" * 513):
            with self.subTest(value=value), self.assertRaises(ValueError):
                validate_entries(REGISTRY, {key: {"value": value, "apply": "frontend"}})
        for invalid in ("advanced.css.--mha-private", "advanced.css.--x\n", "advanced.css.--x;bad", "advanced.css.--", "advanced.css.--x@unknown"):
            with self.subTest(key=invalid), self.assertRaises(ValueError):
                validate_entries(REGISTRY, {invalid: {"value": "0", "apply": "frontend"}})

    def test_header_appearance_scope(self):
        legacy = {
            "header.color": {"value": "#112233", "apply": "dashboards"},
            "header.opacity": {"value": 0, "apply": "dashboards"},
            "header.sameAsPage": {"value": False, "apply": "dashboards"},
            "header.actions": {"value": True, "apply": "dashboards"},
        }
        self.assertEqual(validate_entries(REGISTRY, legacy), {
            key: {**entry, "apply": "frontend"} if key != "header.actions" else entry
            for key, entry in legacy.items()
        })
        self.assertEqual(validate_entries(REGISTRY, legacy, dashboard=True), legacy)
        with self.assertRaises(ValueError):
            validate_entries(REGISTRY, {"header.color": {"value": "#112233", "apply": "frontend"}}, dashboard=True)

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
            ("screensaver.clock", True),
            ("native.history", True),
            ("dialog.blur", 12),
            ("dialog.brightness", "75%"),
            ("dialog.brightness", 201),
            ("icons.sidebar", {"lovelace": "<svg>"}),
            ("sidebar.title", False),
            ("sidebar.title", " \u00a0 "),
            ("sidebar.title", "\ufeff"),
            ("sidebar.title", "A\nB"),
            ("sidebar.title", "A\u2028B"),
            ("sidebar.title", "\ud800"),
            ("sidebar.title", "🏠" * 81),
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

    async def test_legacy_header_preferences_load_without_loss(self):
        self.storage.async_load.return_value = {
            "shared": {"": {"revision": 4, "entries": {"header.opacity": {"value": 0, "apply": "dashboards"}}}},
            "users": {"a": {"test": {"revision": 2, "entries": {"header.color": {"value": "#112233", "apply": "dashboards"}}}}},
            "control_revision": 0,
        }
        await self.prefs.load()
        docs = self.prefs.snapshot("a")["documents"]
        self.assertEqual(docs[0]["entries"]["header.opacity"], {"value": 0, "apply": "frontend"})
        self.assertEqual(docs[0]["revision"], 4)
        self.assertEqual(docs[1]["entries"]["header.color"], {"value": "#112233", "apply": "dashboards"})
        await self.prefs.put("a", "shared", "", 4, {"header.blur": {"value": "0px", "apply": "dashboards"}})
        self.assertEqual(self.prefs.snapshot("a")["documents"][0]["entries"]["header.blur"], {"value": "0px", "apply": "frontend"})

    async def test_migration(self):
        store = object.__new__(PreferenceStore)
        migrated = await store._async_migrate_func(1, 1, {
            "shared": {"test": {"revision": 4, "entries": {"shape.cards": "0px"}}},
            "users": {},
        })
        self.assertEqual(migrated["shared"]["test"]["entries"]["shape.cards"], {"value": "0px", "apply": "dashboards"})
