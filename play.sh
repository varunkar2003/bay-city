#!/bin/sh
# macOS and Linux: ./play.sh
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null 2>&1 || { echo "Node.js is needed: https://nodejs.org"; exit 1; }
exec node serve.mjs
