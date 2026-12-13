# Camper-HA

Echtes Home Assistant Core mit Raspberry-Pi-ähnlichen CPU-/RAM-Limits und einem simulierten Camper
(Batterie, Solar, Wasser, Temperaturen, GPS, Pumpe/Heizung schalten), der über MQTT Daten liefert.

Drei Images, gebaut von GitHub Actions und vom eigenen Docker-Server gezogen:

| Image | Inhalt |
|---|---|
| `ha` | Home Assistant + Camper-Konfiguration (beim ersten Start nach `/config` kopiert, nie überschrieben) |
| `mqtt` | Mosquitto-Broker |
| `simulator` | Python-Telemetriegenerator mit MQTT-Discovery |

## Deployment

1. Auf `main` pushen. Der Workflow baut die Images und lädt sie nach `ghcr.io/marcneumann/camper-ha/{ha,mqtt,simulator}`.
2. Auf dem Server:
   ```sh
   docker login ghcr.io                  # Benutzer + GitHub-PAT mit read:packages (entfällt bei öffentlichen Paketen)
   cp .env.example .env                  # REGISTRY_IMAGE ist vorbelegt; Pi-Profil wählen
   docker compose pull && docker compose up -d
   ```
3. `http://<server>:8333` öffnen und das Onboarding abschließen.
4. **MQTT-Integration einmal hinzufügen**: Einstellungen > Geräte & Dienste > Integration hinzufügen > MQTT, Broker `mqtt`, Port `1883`. Danach erscheinen das Gerät *Camper* und alle Entitäten automatisch; ein Dashboard *Camper* steht in der Seitenleiste.

## Ausprobieren

- `SCENARIO=low_battery` in `.env`, dann `docker compose up -d`: Die Batterie entlädt sich, Warnung und Heizung-aus-Automation lösen aus.
- `SCENARIO=freeze`: Die Außentemperatur fällt unter 1 °C, die Frostwarnung löst aus.
- `TIME_SPEEDUP=60`: Spult den Tag-/Nacht-Solarzyklus vor.
- `docker stats`: Prüft die CPU-/RAM-Limits des gewählten Pi-Profils.

Mit `HA_PORT` in `.env` lässt sich ein anderer Host-Port setzen.

Hinweis: Das MQTT-Broker-Setup von HA lässt sich in aktuellen HA-Versionen nicht per YAML vorbelegen, daher Schritt 4.

## Tablet-Dashboard (live)

Das Challenger-260-Dashboard (`mockup/`, Quellen in `mockup/src`) steckt im HA-Image und wird von HA selbst ausgeliefert:

`http://<server>:8333/local/camper.html`

1. In HA: Profil (unten links) > Sicherheit > **Langlebige Zugriffstoken** > eines erstellen.
2. Seite öffnen, oben auf die graue **Demodaten**-Anzeige tippen, die HA-URL (vorausgefüllt) und das Token eingeben. Das Token bleibt nur in diesem Browser (localStorage). Die Anzeige wird grün und alle Bedienelemente steuern jetzt HA: 8 Lichter, Kabinenschloss, Webasto-Heizung (Schalter + Zieltemperatur + Heizen/Lüften), Dachlüfter, Pumpe, Ventile, Bett/Tisch, Landstrom, Toilettenprotokoll; Füllstände, Leistung und Temperaturen kommen aus den Sensoren, die Diagramme aus der HA-Historie.
3. iPad: Safari > Teilen > Zum Home-Bildschirm für eine Vollbild-App.

Entitäten werden über ihre MQTT-Unique-ID (`camper_sim_*`) gefunden, Umbenennen in HA bricht die Seite also nicht. Türen/Fenster sind im Dashboard nur lesbar (im Simulator ändern mit `mosquitto_pub -t camper/win_kitchen/set -m ON`).
Seite nach Änderungen an `mockup/src` neu bauen: `cd mockup && npm install && node build.mjs` (aktualisiert auch `ha/config/www/camper.html`).
Noch nicht angebunden: Kartenposition (feste Beispielposition), Fahrtenverlauf und Einstellungs-Regler. Mit einer echten Webasto ersetzt eine W-Bus-Brücke den Simulator und stellt dieselben Entitäten bereit.

## Camper-Dashboard in Lovelace (Seitenleiste: **Camper**)

Dasselbe Dashboard wie die Seite oben, aber als Lovelace-Dashboard: Es steht in der HA-Seitenleiste, nutzt die HA-Anmeldung (**kein Token nötig**) und läuft auch in der HA-App.

- Technik: eine eigene Lovelace-Karte `custom:camper-dashboard-card` (`mockup/src/card.js`, gebaut nach `ha/config/www/camper-card.js`). `configuration.yaml` lädt sie über `frontend: extra_module_url`, das Dashboard `ha/config/dashboards/camper_live.yaml` ist eine Panel-Ansicht mit genau dieser Karte. Die Versionsnummer hinter `?v=` in `configuration.yaml` setzt `node build.mjs` automatisch (Cache-Busting).
- Die Karte findet die Entitäten über die Entity-Registry (MQTT-Unique-ID `camper_sim_*`). Dafür braucht der HA-Benutzer Administratorrechte.
- Auf dem iPad die Seitenleiste ausblenden (Profil > Seitenleiste immer ausblenden), dann hat die Karte die volle Breite. Mit offener Seitenleiste passt alles auch noch, nur der Grundriss wird kleiner.
- Die Seite `/local/camper.html` (mit Token) gibt es weiterhin.

## Natives Lovelace-Dashboard (Apple-Stil, Sidebar: **Camper (nativ)**)

Ein weiteres, natives Dashboard aus eingebauten Karten. Es nutzt nur eingebaute Karten (Sections-Layout, Tile-Karten mit Bedienfunktionen) und das Theme **Camper** (hell und dunkel, runde Karten, iOS-Blau/Grün). Ansichten: Home, Lichter, Strom, Wasser, Klima, Reisen. Kein Token nötig, funktioniert in der HA-App und im Browser; auf dem iPad die HA-App oder Safari > Zum Home-Bildschirm nutzen.

- Die Lichtszenen (Welcome, Cosy, Reading, Movie, Good night, All off) sind die Skripte `script.camper_scene_*` aus `ha/config/packages/camper.yaml`.
- Die älteren Seiten gibt es weiterhin: **Camper (basic)** in der Seitenleiste und die eigenständige Seite unter `/local/camper.html`.
- Dem Image gehören und bei jedem Containerstart aufgefrischt werden: `configuration.yaml`, `dashboards/`, `themes/`, `packages/`, `www/`. Eigene Automationen, Secrets und alles, was in der Oberfläche erstellt wurde, bleibt unberührt. Zum Anpassen eines Dashboards eine Kopie unter neuem Namen anlegen und in `configuration.yaml` registrieren (sonst wird die Änderung beim Neustart überschrieben).
- Entity-IDs folgen der HA-Benennung aus dem Entitätsnamen, z. B. `light.camper_lounge_main_light`. Die Dashboard-Dateien wurden gegen die Entitätsliste des Simulators geprüft.
