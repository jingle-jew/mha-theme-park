#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
engine="${MHA_CONTAINER_ENGINE:-podman}"
version="${MHA_HA_VERSION:-2026.12.3}"
port="${MHA_HA_PORT:-18123}"
name="mha-theme-park-lab-$port"
config="$root/.lab/config-$port"
mkdir -p "$config"
cp "$root"/tests/lab/*.yaml "$config/"
if [[ "${1:-}" == "installed" ]]; then
  mkdir -p "$config/custom_components"
  python3 -m zipfile -e "$root/dist/mha-theme-park-$(node -p "require('$root/package.json').version")-manual.zip" "$config"
fi
if "$engine" container inspect "$name" >/dev/null 2>&1; then
  "$engine" restart "$name"
else
  "$engine" run -d --name "$name" -p "127.0.0.1:$port:8123" -v "$config:/config:Z" "ghcr.io/home-assistant/home-assistant:$version"
fi
