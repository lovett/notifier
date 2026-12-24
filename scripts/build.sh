#!/usr/bin/env sh

set -eu

cd "$(dirname "$0")/../"

. scripts/vars.sh

VERSION_FILE="server/public/version.txt"

DATE=$(date +'%Y.%m.%d')

if [ -d ".jj" ]; then
    REV=$(jj log -r @- -T 'commit_id.short(5) ++ "\n"' --no-graph)
else
    REV=$(git rev-parse --short=5 HEAD)
fi

APP_VERSION="$DATE+$REV"

echo "$APP_VERSION" > "$VERSION_FILE"

rm -f server/public/*.html server/public/*.js server/public/*.css
$BUN build ui/index.html ui/worker.ts --outdir server/public

# Externals for pg-native and supports-color avoid TS100151 warnings.
$BUN compile \
    --trim \
    --external=pg-native \
    --external=supports-color \
    --outfile=notifier \
    --asset server/public \
    server/server.ts

if [ -d ".jj" ]; then
    jj restore --quiet "$VERSION_FILE"
else
    git checkout -q "$VERSION_FILE"
fi

echo $APP_VERSION
