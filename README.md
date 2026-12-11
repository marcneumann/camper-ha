# Camper-HA

Real Home Assistant Core running under Raspberry Pi-like CPU/RAM limits, with a simulated camper
(battery, solar, water, temperatures, GPS, pump/heater switches) feeding it over MQTT.

Three images, built by GitLab CI and pulled by your Docker server:

| Image | What |
|---|---|
| `ha` | Home Assistant + camper config (seeded into `/config` on first start, never overwritten) |
| `mqtt` | Mosquitto broker |
| `simulator` | Python telemetry generator with MQTT discovery |

## Deploy

1. Push this repo to GitLab (default branch). The pipeline builds and pushes the images to the project's Container Registry.
2. On the server:
   ```sh
   docker login registry.gitlab.com      # deploy token with read_registry
   cp .env.example .env                  # set REGISTRY_IMAGE, pick Pi profile
   docker compose pull && docker compose up -d
   ```
3. Open `http://<server>:8333`, finish onboarding.
4. **Add the MQTT integration once**: Settings > Devices & services > Add integration > MQTT, broker `mqtt`, port `1883`. The *Camper* device and all entities then appear automatically; a *Camper* dashboard is in the sidebar.

## Try it

- `SCENARIO=low_battery` in `.env`, then `docker compose up -d` — battery drains, alert + heater-off automations fire.
- `SCENARIO=freeze` — exterior temp drops below 1 °C, freeze warning fires.
- `TIME_SPEEDUP=60` — fast-forward the day/night solar cycle.
- `docker stats` — confirm the CPU/RAM caps of the chosen Pi profile.

Change `HA_PORT` in `.env` to use another host port.

Note: HA's MQTT broker setup can't be seeded by YAML in current HA versions, hence step 4.
