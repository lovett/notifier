#!/usr/bin/env sh

set -eu

cd "$(dirname "$0")/../"

. scripts/vars.sh
if command -v podman >/dev/null 2>&1; then
    if ! podman image exists "$BUN_IMAGE"; then
        echo "Pulling $BUN_IMAGE"
        podman pull -q "$BUN_IMAGE"
    fi

    if ! podman image exists "$BIOME_IMAGE"; then
        echo "Pulling $BIOME_IMAGE"
        podman pull -q "$BIOME_IMAGE"
    fi
fi

$BUN install
