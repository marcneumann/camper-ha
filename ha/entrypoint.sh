#!/bin/sh
# Seed /config with defaults without overwriting existing files.
set -e
mkdir -p /config
cp -rn /defaults/. /config/
exec "$@"
