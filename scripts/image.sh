#!/usr/bin/env sh

set -eu

cd "$(dirname "$0")/../"

. scripts/vars.sh

scripts/build.sh

# Rootless mode isn't supported on FreeBSD.
case "$(uname -s)" in
    FreeBSD)
        PODMAN="doas podman"
        ;;
    *)
        PODMAN="podman"
        ;;
esac

$PODMAN build -t notifier \
        --os=linux \
        --inherit-labels=false \
        --network=host \
        --label=org.opencontainers.image.base.name="$BUN_IMAGE" \
        --label=org.opencontainers.image.created="$(date -Iseconds)" \
        --label=org.opencontainers.image.description="$(jq -r .description package.json)" \
        --label=org.opencontainers.image.revision="$(git rev-parse HEAD)" \
        --label=org.opencontainers.image.title="$(jq -r .name package.json)" \
        --label=org.opencontainers.image.url="$(jq -r .homepage package.json)" \
        --label=notifier.version="$APP_VERSION" \
        .
