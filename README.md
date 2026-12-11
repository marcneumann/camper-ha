# Camper-HA

Real Home Assistant Core running under Raspberry Pi-like CPU/RAM limits, with a simulated camper
(battery, solar, water, temperatures, GPS, pump/heater switches) feeding it over MQTT.

Three images, built by GitHub Actions and pulled by your Docker server:

| Image | What |
|---|---|
| `ha` | Home Assistant + camper config (seeded into `/config` on first start, never overwritten) |
| `mqtt` | Mosquitto broker |
| `simulator` | Python telemetry generator with MQTT discovery |

## Deploy

1. Push to `main`. The workflow builds and pushes the images to `ghcr.io/marcneumann/camper-ha/{ha,mqtt,simulator}`.
2. On the server:
   ```sh
   docker login ghcr.io                  # user + GitHub PAT with read:packages (skip if packages are public)
   cp .env.example .env                  # REGISTRY_IMAGE is preset; pick Pi profile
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

## Tablet dashboard (live)

The Challenger 260 dashboard (`mockup/`, source in `mockup/src`) ships inside the HA image and is served by HA itself:

`http://<server>:8333/local/camper.html`

1. In HA: profile (bottom left) > Security > **Long-lived access tokens** > create one.
2. Open the page, tap the grey **Demo data** pill in the header, enter the HA URL (pre-filled) and the token. The token stays in that browser only (localStorage). The pill turns green and every control now drives HA: 8 lights, cabin lock, Webasto heater (switch + target + heat/vent), superfan, pump, valves, bed/table, shore power; levels, power and temperatures come from the sensors, charts from HA history.
3. iPad: Safari > Share > Add to Home Screen for a full-screen app.

Entities are found by their MQTT unique id (`camper_sim_*`), so renaming entities in HA does not break the page. Doors/windows are read-only in the dashboard (change them in the simulator via `mosquitto_pub -t camper/win_kitchen/set -m ON`).
Rebuild the page after editing `mockup/src`: `cd mockup && npm install && node build.mjs` (also refreshes `ha/config/www/camper.html`).
Not wired yet: map position (still the fixed sample spot), trips history and the settings sliders. With a real Webasto the simulator is replaced by a W-Bus bridge exposing the same entities.

## Lovelace dashboard (Apple style)

A second, native dashboard sits in the HA sidebar as **Camper** (icon: van). It uses only built-in cards (sections layout, tile cards with feature controls) plus the **Camper** theme (light and dark, rounded cards, iOS blue/green). Views: Home, Lights, Power, Water, Climate, Trips. No token needed, it works in the HA app and in the browser; on an iPad use the HA app or Safari > Add to Home Screen.

- The light scenes (Welcome, Cosy, Reading, Movie, Good night, All off) are scripts `script.camper_scene_*` from `ha/config/packages/camper.yaml`.
- The old pages are still there: **Camper (basic)** in the sidebar and the standalone page at `/local/camper.html`.
- Files owned by the image and refreshed on every container start: `configuration.yaml`, `dashboards/`, `themes/`, `packages/`, `www/`. Your automations, secrets and anything made in the UI are not touched. To customise a dashboard, copy it to a new file and register it in `configuration.yaml` (otherwise your edit is overwritten on restart).
- Entity ids follow HA's naming from the entity name, e.g. `light.camper_lounge_main_light`. The dashboard files were checked against the simulator's entity list.
