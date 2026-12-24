#!/usr/bin/env sh
# shellcheck disable=SC2034 # Variables are used in other scripts.

BUN_IMAGE="docker.io/oven/bun:1-alpine"

if command -v podman >/dev/null 2>&1; then
    BUN="podman run --rm -v $PWD:/app:Z -w /app $BUN_IMAGE bun"
fi

if command -v bun >/dev/null 2>&1; then
    BUN="bun"
fi
