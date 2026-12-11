#!/bin/sh
# Seed /config with defaults without overwriting existing files.
set -e
mkdir -p /config
cp -rn /defaults/. /config/
# The dashboard page ships with the image: always refresh it so image updates reach /local/camper.html
if [ -d /defaults/www ]; then mkdir -p /config/www && cp -f /defaults/www/* /config/www/; fi
exec "$@"
