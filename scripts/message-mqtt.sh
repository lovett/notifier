#!/usr/bin/env sh

set -eu

PAYLOAD=$(cat <<'EOF'
{
  "recipient": "notifier",
  "title": "mqtt test message",
  "source": "message-mqtt.sh"
}
EOF
)

mosquitto_pub -h localhost -t notifier/send -m "$PAYLOAD"
