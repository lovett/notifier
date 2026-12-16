#!/usr/bin/env sh

set -eu

cd "$(dirname "$0")/../"

MAIN=$(jq -r .main package.json)

export NOTIFIER_MQTT_BROKER="mqtt://notifier:notifier@localhost:1883"

bun --watch --trace-warnings run "$MAIN"
