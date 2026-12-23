#!/usr/bin/env sh

set -eu

cd "$(dirname "$0")/../"

. scripts/vars.sh

lint_server() {
    echo "Running bun lint on server files..."
	$BUN lint server

    echo ""

    echo "Running tsc on server files..."
    $BUN x tsc --noEmit --project server
}

lint_ui() {
    echo "Running bun lint on ui files..."
    $BUN lint ui

    echo ""

    echo "Running tsc on ui files..."
    $BUN x tsc --noEmit --project ui
}

case "${1:-}" in
    server)
        lint_server
        ;;
    ui)
        lint_ui
        ;;
    *)
        lint_server
        lint_ui
        ;;
esac
