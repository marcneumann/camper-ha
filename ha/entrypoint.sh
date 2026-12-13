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
# HA-MCP custom component: replaced only when the image ships a different version
mkdir -p /config/custom_components
if [ "$(cat /config/custom_components/.ha_mcp_tools.id 2>/dev/null)" != "$(cat /opt/ha_mcp_tools.id)" ]; then
  rm -rf /config/custom_components/ha_mcp_tools
  cp -r /opt/ha_mcp_tools /config/custom_components/ha_mcp_tools
  cp /opt/ha_mcp_tools.id /config/custom_components/.ha_mcp_tools.id
  echo "ha_mcp_tools installed: $(cat /opt/ha_mcp_tools.id)"
fi
# editable dashboard "Camper2": registered once, never overwritten afterwards
python3 /seed_dashboards.py || echo "seed_dashboards failed (ignored)"
exec "$@"
