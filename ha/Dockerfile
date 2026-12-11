FROM ghcr.io/home-assistant/home-assistant:stable

# Default config is baked in; entrypoint seeds /config on first start only.
COPY config/ /defaults/
COPY entrypoint.sh /entrypoint-camper.sh
RUN chmod +x /entrypoint-camper.sh

ENTRYPOINT ["/entrypoint-camper.sh"]
CMD ["/init"]
