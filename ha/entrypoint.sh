#!/bin/sh
# Seed /config with defaults without overwriting existing files (automations, secrets, UI changes stay).
set -e
mkdir -p /config
cp -rn /defaults/. /config/
# These are owned by the image and refreshed on every start so updates reach existing volumes:
# main config, dashboards, theme, scene package and the standalone page.
cp -f /defaults/configuration.yaml /config/configuration.yaml
for d in dashboards themes packages www; do
  if [ -d "/defaults/$d" ]; then mkdir -p "/config/$d" && cp -rf "/defaults/$d/." "/config/$d/"; fi
done
# dashboards that no longer exist (old native Lovelace pages)
rm -f /config/dashboards/camper_home.yaml /config/dashboards/camper.yaml
# editable dashboard "Camper2": registered once, never overwritten afterwards
python3 /seed_dashboards.py || echo "seed_dashboards failed (ignored)"
exec "$@"
