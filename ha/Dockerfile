FROM ghcr.io/home-assistant/home-assistant:stable

# HA-MCP integration (custom component, runs inside HA Core, no add-on/Supervisor needed).
# Release asset of homeassistant-ai/ha-mcp, pinned by version and sha256 (sources checked against the git repo).
ARG HAMCP_VERSION=v10.0.0.dev4017
ARG HAMCP_SHA256=52bdda3b55fd6c9d87325a2246449914d41ae09f55d74382eb00ff99d6cb343e
ADD --checksum=sha256:${HAMCP_SHA256} https://github.com/homeassistant-ai/ha-mcp/releases/download/${HAMCP_VERSION}/ha_mcp_tools.zip /tmp/ha_mcp_tools.zip
RUN python3 -c "import zipfile; zipfile.ZipFile('/tmp/ha_mcp_tools.zip').extractall('/opt/ha_mcp_tools')" \
 && echo "${HAMCP_VERSION}-${HAMCP_SHA256}" > /opt/ha_mcp_tools.id && rm /tmp/ha_mcp_tools.zip

# Default config is baked in; entrypoint seeds /config on first start only.
COPY config/ /defaults/
COPY seed/ /seed/
COPY seed_dashboards.py /seed_dashboards.py
COPY entrypoint.sh /entrypoint-camper.sh
RUN chmod +x /entrypoint-camper.sh

ENTRYPOINT ["/entrypoint-camper.sh"]
CMD ["/init"]
