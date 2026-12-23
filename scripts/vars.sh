#!/usr/bin/env sh

# Bun image should match Containerfile
if command -v podman >/dev/null 2>&1; then
    BUN_IMAGE="docker.io/oven/bun:1.5-distroless"
    BUN="podman run --rm -v $PWD:/app:Z -w /app $BUN_IMAGE bun"
fi

if command -v bun >/dev/null 2>&1; then
    BUN="bun"
fi
