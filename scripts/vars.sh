#!/usr/bin/env sh

# shellcheck disable=SC2034
VERSION_FILE="server/public/version.txt"

# Bun image should match Containerfile
if command -v podman >/dev/null 2>&1; then
    BUN_IMAGE="docker.io/oven/bun:1.4.2-alpine"
    BUN="podman run --rm -v $PWD:/app:Z -w /app $BUN_IMAGE bun"

    BIOME_IMAGE="ghcr.io/biomejs/biome"
    BIOME="podman run --rm -v $PWD:/app:Z -w /app $BIOME_IMAGE"
fi

if command -v biome >/dev/null 2>&1; then
    BIOME="biome"
fi

if command -v bun >/dev/null 2>&1; then
    BUN="bun"
fi
