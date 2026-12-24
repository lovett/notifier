#!/usr/bin/env sh

# Build a container image using buildah.
# Runs buildh as root under FreeBSD because rootless mode isn't supported.
# Runs rootless otherwise.

set -eu

cd "$(dirname "$0")/../"

if ! command -v buildah >/dev/null 2>&1; then
    echo "buildah is not installed"
    exit 1
fi

. scripts/vars.sh

APP_VERSION=$(sh scripts/build.sh | tail -n 1)

BUILDAH="buildah"

if [ "$(uname -s)" = "FreeBSD" ]; then
    BUILDAH="doas buildah"
fi

container=$($BUILDAH from --os=linux "$BUN_IMAGE")

$BUILDAH copy "$container" ./notifier

$BUILDAH config \
         --env "NOTIFIER_HTTP_IP=0.0.0.0" \
         --env "NOTIFIER_DB_DSN=postgres://notifier@host.containers.internal/notifier" \
         --label - \
         --label=org.opencontainers.image.base.name="$BUN_IMAGE" \
         --label=org.opencontainers.image.created="$(date -Iseconds)" \
         --label=org.opencontainers.image.description="$(jq -r .description package.json)" \
         --label=org.opencontainers.image.revision="$(git rev-parse HEAD)" \
         --label=org.opencontainers.image.title="$(jq -r .name package.json)" \
         --label=org.opencontainers.image.url="$(jq -r .homepage package.json)" \
         --label=notifier.version="$APP_VERSION" \
         --os linux \
         --port "8080/tcp" \
         --entrypoint "./notifier" \
         --user bun \
         "$container"

$BUILDAH commit "$container" "notifier"
