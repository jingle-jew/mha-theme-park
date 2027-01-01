"""Build deterministic manual and HACS archives from the compiled integration."""

from hashlib import sha256
import json
import os
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
DOMAIN = "mha_theme_park"
INTEGRATION = ROOT / "custom_components" / DOMAIN
DIST = ROOT / "dist"
REQUIRED_FILES = {
    "__init__.py", "config_flow.py", "manifest.json", "registry.json",
    "translations/en.json", "translations/fr.json", "brand/icon.png", "brand/icon@2x.png",
    "frontend/mha-theme-park.js",
}
DEVELOPMENT_DIRECTORIES = {"__pycache__", "node_modules", "tests"}


def distribution_files(root):
    """Skip hidden files and development directories in both build inputs."""
    for path in root.rglob("*"):
        parts = path.relative_to(root).parts
        if any(part.startswith(".") or part in DEVELOPMENT_DIRECTORIES for part in parts):
            continue
        if path.is_symlink():
            raise RuntimeError(f"Unexpected symlink in distribution input: {path}")
        if path.is_file():
            yield path


def third_party_notices():
    """Collect the production licenses for code bundled by Vite."""
    lock = json.loads((ROOT / "package-lock.json").read_text())
    for path, package in sorted(lock["packages"].items()):
        if not path or package.get("dev"):
            continue
        directory = ROOT / path
        license_files = [p for p in directory.iterdir() if p.name.upper() in {"LICENSE", "LICENSE.MD", "LICENSE.TXT"}]
        if not license_files and path == "node_modules/@lit-labs/ssr-dom-shim":
            # The browser build excludes the Node shim. Its npm tarball omits the shared Lit license.
            license_files = [ROOT / "node_modules/lit/LICENSE"]
        if not license_files:
            raise RuntimeError(f"No distribution license found for {path}")
        yield f"{path.removeprefix('node_modules/')} {package.get('version')}\n"
        for license_file in sorted(license_files):
            yield license_file.read_text(encoding="utf-8")
            yield "\n"


def write_zip(path, files):
    """Give a stable order and metadata to every archive entry."""
    if len(files) > 50_000 or sum(map(len, files.values())) > 100 * 1024 * 1024:
        raise RuntimeError(f"{path.name} exceeds the Marketplace extraction limits")
    with ZipFile(path, "w", compression=ZIP_DEFLATED, compresslevel=9) as archive:
        for name, contents in sorted(files.items()):
            info = ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            info.external_attr = 0o100644 << 16
            info.create_system = 3
            archive.writestr(info, contents, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(path) as archive:
        if archive.testzip() or set(archive.namelist()) != set(files):
            raise RuntimeError(f"Invalid archive {path.name}")
    path.with_suffix(".zip.sha256").write_text(f"{sha256(path.read_bytes()).hexdigest()}  {path.name}\n")
    print(path)


def main():
    """Package the same version and assets for both layouts."""
    manifest = json.loads((INTEGRATION / "manifest.json").read_text())
    package = json.loads((ROOT / "package.json").read_text())
    lock = json.loads((ROOT / "package-lock.json").read_text())
    hacs = json.loads((ROOT / "hacs.json").read_text())
    version = manifest["version"]
    if {package["version"], lock["version"], lock["packages"][""]["version"]} != {version}:
        raise RuntimeError("Version mismatch")
    if os.environ.get("RELEASE_TAG", f"v{version}") != f"v{version}":
        raise RuntimeError(f"Expected RELEASE_TAG v{version}")
    if manifest["domain"] != DOMAIN or hacs["zip_release"] is not True or hacs["filename"] != f"{DOMAIN}.zip":
        raise RuntimeError("Distribution configuration mismatch")
    files = {
        path.relative_to(INTEGRATION).as_posix(): path.read_bytes()
        for path in distribution_files(INTEGRATION)
        if path.suffix in {".py", ".json", ".png"}
        and path.relative_to(INTEGRATION).parts[0] != "frontend"
    }
    frontend = DIST / "frontend"
    for path in distribution_files(frontend):
        if path.suffix not in {".js", ".css"}:
            raise RuntimeError(f"Unexpected frontend build output: {path.relative_to(frontend)}")
        files[f"frontend/{path.relative_to(frontend).as_posix()}"] = path.read_bytes()
    if missing := REQUIRED_FILES - files.keys():
        raise RuntimeError(f"Missing distribution files: {', '.join(sorted(missing))}")
    for name, contents in files.items():
        if not name.endswith(".js"):
            continue
        for reference in re.findall(rb"""(?:from\s*|import\(\s*)["'](\./[^"']+\.js)["']""", contents):
            path = Path(name).parent / reference.decode()
            if path.as_posix() not in files:
                raise RuntimeError(f"Missing {path} referenced in {name}")
    files["LICENSE"] = (ROOT / "LICENSE").read_bytes()
    files["THIRD_PARTY_NOTICES.txt"] = "\n".join(third_party_notices()).encode()
    write_zip(DIST / hacs["filename"], files)
    write_zip(DIST / f"mha-theme-park-{version}-manual.zip", {
        f"custom_components/{DOMAIN}/{name}": contents for name, contents in files.items()
    })


if __name__ == "__main__":
    main()
