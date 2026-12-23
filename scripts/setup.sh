#!/usr/bin/env sh

set -eu

cd "$(dirname "$0")/../"

. scripts/vars.sh
if command -v podman >/dev/null 2>&1; then
    if ! podman image exists "$BUN_IMAGE"; then
        echo "Pulling $BUN_IMAGE"
        podman pull -q "$BUN_IMAGE"
    fi
fi

$BUN install
