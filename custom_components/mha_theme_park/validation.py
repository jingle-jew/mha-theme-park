"""Validation shared with the browser through the bundled registry."""

from __future__ import annotations

from collections.abc import Mapping
from math import isfinite
import re
from typing import Any
from urllib.parse import urlsplit

DASHBOARD = re.compile(r"[a-z0-9][a-z0-9_-]{0,99}\Z")
COLOR = re.compile(r"(?:#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{1}|[0-9a-fA-F]{3}|[0-9a-fA-F]{5})?|transparent)\Z")
ICON = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}:[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}\Z")
MAP_KEY = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9 _.:/()-]{0,99}\Z")
SENSOR = re.compile(r"binary_sensor\.[a-z0-9_]{1,100}\Z")
WEATHER = re.compile(r"weather\.[a-z0-9_]{1,100}\Z")
TIME = re.compile(r"(?:[01][0-9]|2[0-3]):[0-5][0-9]\Z")
LENGTH = re.compile(r"(?:0|[0-9]{1,3}(?:\.[0-9]{1,2})?px)\Z")
TEXT_CONTROL = re.compile(r"[\x00-\x1f\x7f-\x9f\u2028\u2029\ud800-\udfff]")
IMAGE_BAD_CHARS = re.compile(r"[\x00-\x20\x7f\"'\\()<>\x80-\uffff]")
CSS_NAME = re.compile(r"--[A-Za-z_][A-Za-z0-9_-]{0,126}\Z")
CSS_VALUE = re.compile(r"[A-Za-z0-9_#.,%+*/() -]{1,512}\Z")
CSS_FUNCTIONS = frozenset(("var", "calc", "min", "max", "clamp", "rgb", "rgba", "hsl", "hsla",
    "hwb", "lab", "lch", "oklab", "oklch", "color", "color-mix", "linear-gradient", "radial-gradient",
    "conic-gradient", "blur", "brightness", "contrast", "saturate", "opacity", "drop-shadow"))


def valid_css_value(value: Any) -> bool:
    if not _match(CSS_VALUE, value) or not value.strip() or "/*" in value or "*/" in value:
        return False
    depth = 0
    for char in value:
        if char == "(":
            depth += 1
        elif char == ")":
            depth -= 1
        if not 0 <= depth <= 12:
            return False
    return depth == 0 and all(
        name.lower() in CSS_FUNCTIONS
        for name in re.findall(r"([A-Za-z_][A-Za-z0-9_-]*) *\(", value)
    )


def valid_dashboard(value: str) -> bool:
    """Allow web routes that Home Assistant uses for dashboard panels."""
    return isinstance(value, str) and DASHBOARD.fullmatch(value) is not None


def _match(pattern: re.Pattern, value: Any) -> bool:
    return isinstance(value, str) and pattern.fullmatch(value) is not None


def _image_url(value: Any) -> bool:
    if not isinstance(value, str) or not 1 <= len(value) <= 1500:
        return False
    if IMAGE_BAD_CHARS.search(value) or value.startswith("//"):
        return False
    try:
        url = urlsplit(value)
        if value.startswith("/"):
            return not url.netloc and not url.scheme
        return (
            value.startswith("https://")
            and bool(url.hostname)
            and url.username is None
            and url.password is None
        )
    except ValueError:
        return False


def valid_value(definition: Mapping[str, Any], value: Any) -> bool:
    """Check a scalar or bounded typed collection."""
    kind = definition["type"]
    if kind == "css":
        return valid_css_value(value)
    if kind == "boolean":
        return type(value) is bool
    if kind in ("length", "number"):
        if kind == "length":
            if not _match(LENGTH, value):
                return False
            value = float(value.removesuffix("px"))
        return (
            type(value) in (int, float)
            and definition["min"] <= value <= definition["max"]
            and isfinite(value)
        )
    if kind == "enum":
        return isinstance(value, str) and value in definition["choices"]
    if kind == "text":
        return (
            isinstance(value, str)
            and 1 <= len(value) <= definition["max"]
            and not TEXT_CONTROL.search(value)
            and any(not char.isspace() and char != "\ufeff" for char in value)
        )
    if kind == "image":
        return _image_url(value)
    if kind == "dashboards":
        return (
            isinstance(value, list)
            and len(value) <= 100
            and all(valid_dashboard(item) for item in value)
            and len(set(value)) == len(value)
        )
    if kind == "gauge-families":
        return (
            isinstance(value, dict) and len(value) <= 50
            and all(
                isinstance(key, str) and len(key) <= 150
                and re.fullmatch(r"[a-z0-9_]+\.[a-z0-9_]+(?:\.[a-z0-9_]+)?", key)
                and isinstance(item, str)
                and item in ("temperature", "liquid", "battery", "humidity", "generic")
                for key, item in value.items()
            )
        )
    if kind in ("icons", "colors", "names"):
        return (
            isinstance(value, dict)
            and len(value) <= 50
            and all(
                _match(MAP_KEY, key)
                and key not in ("constructor", "prototype")
                and (
                    isinstance(item, str) and bool(item.strip()) and len(item) <= 100
                    and not re.search(r"[\x00-\x1f\x7f]", item)
                    if kind == "names" else _match(ICON if kind == "icons" else COLOR, item)
                )
                for key, item in value.items()
            )
        )
    return _match({"color": COLOR, "time": TIME, "sensor": SENSOR, "weather": WEATHER}[kind], value)


def validate_entries(
    registry: Mapping[str, Any], entries: Any, *, dashboard: bool = False
) -> dict:
    """Accept only declared preferences in a sparse server document."""
    if not isinstance(entries, dict) or len(entries) > len(registry) * 3 + 200:
        raise ValueError("Invalid preference document")
    normalized = {}
    css_count = 0
    for key, entry in entries.items():
        if not isinstance(key, str):
            raise ValueError("Invalid preference key")
        base, separator, mode = key.partition("@")
        definition = registry.get(base)
        if base.startswith("advanced.css."):
            name = base.removeprefix("advanced.css.")
            if _match(CSS_NAME, name) and not name.startswith("--mha-"):
                css_count += 1
                if css_count > 200:
                    raise ValueError("Too many custom CSS variables")
                definition = {"type": "css", "modes": True}
        if not definition or definition.get("device") or (
            separator and (not definition.get("modes") or mode not in ("light", "dark"))
        ):
            raise ValueError("Unknown or inapplicable preference")
        if not isinstance(entry, dict) or set(entry) != {"value", "apply"}:
            raise ValueError("Invalid preference entry")
        application = entry["apply"]
        required = definition.get("application")
        if (
            application not in ("dashboards", "frontend")
            or (required and application != required)
            or (dashboard and application != "dashboards")
            or not valid_value(definition, entry["value"])
        ):
            raise ValueError(f"Invalid value or application for {base}")
        # Legacy global header appearance entries were dashboard-only.
        # Keep their values while extending them to native pages.
        normalized[key] = {**entry, "apply": "frontend"} if definition.get("interfaceWide") and not dashboard else entry
    return normalized
