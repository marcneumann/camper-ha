FROM ghcr.io/home-assistant/home-assistant:stable

# Default config is baked in; entrypoint seeds /config on first start only.
COPY config/ /defaults/
COPY seed/ /seed/
COPY seed_dashboards.py /seed_dashboards.py
COPY entrypoint.sh /entrypoint-camper.sh
RUN chmod +x /entrypoint-camper.sh

ENTRYPOINT ["/entrypoint-camper.sh"]
CMD ["/init"]
