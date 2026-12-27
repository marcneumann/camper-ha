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

## Camper2: das Dashboard aus einzelnen Karten (Seitenleiste: **Camper2**)

Dieselbe Oberfläche, aber in Module zerlegt. Jede Karte ist eine eigene Lovelace-Karte; alle teilen sich den Zustand, ein Schalter in einer Karte ist also sofort in allen anderen sichtbar. Das Dashboard ist **in der Oberfläche bearbeitbar** (Stift oben rechts): Karten verschieben, hinzufügen, entfernen, und in jeder Karte per Schalter einzelne Infos ein- oder ausblenden.

| Seite | Karten |
| --- | --- |
| Übersicht | Anzeigen (Frisch, Grau, Gas, Akku, Solar, Diesel), Physische Übersicht (Grundriss), Fahrzeug, Wetter, Lichtszenen, Schnellzugriff (inkl. Bett und Tisch), Waage |
| Kabine | Lichter, Sicherheit, Möbel (Schnellzugriff mit nur Bett und Tisch), Waage |
| Strom | Strom (Kacheln), Leistung im Zeitverlauf, Ladequellen und Verbraucher |
| Füllstände | Tanks, Toilette, Tankfüllstände im Zeitverlauf, Pumpe und Ventile |
| Klima | Webasto-Heizung, Dachlüfter, Temperaturen jetzt, Temperaturen im Zeitverlauf, Wetter |
| Reisen | Karte und Reiseplanung, Frühere Fahrten, Fahrzeug |

- **Karten hinzufügen:** Bearbeiten > Karte hinzufügen > nach „Camper“ suchen. Es gibt 22 Karten (`custom:camper-plan-card`, `camper-scenes-card`, `camper-quick-card`, `camper-level-card`, `camper-vehicle-card`, `camper-weather-card`, `camper-gauges-card`, `camper-lights-card`, `camper-security-card`, `camper-powertiles-card`, `camper-powerchart-card`, `camper-sources-card`, `camper-tanks-card`, `camper-toilet-card`, `camper-valves-card`, `camper-waterchart-card`, `camper-heater-card`, `camper-fan-card`, `camper-climate-card`, `camper-tempchart-card`, `camper-map-card`, `camper-trips-card`).
- **Infos ein-/ausblenden:** Karte antippen > Stift. Der Editor zeigt pro Karte Schalter (zum Beispiel beim Schnellzugriff: Heizung, Dachlüfter, Pumpe, Schlösser, Landstrom, Bett, Tisch). Ohne Editor gehen dieselben Optionen im YAML (`heater: false`).
- **Verweise:** Ein Tipp auf eine Anzeige oder auf Wassertanks, Akku, Solar oder Temperatur im Grundriss springt zur passenden Seite (Pfad `/camper-2/<seite>`; in den Karten mit Verweisen lässt sich `base_path` ändern).
- **Wetter:** Die Wetter-Karte nimmt die erste `weather.*`-Entität (oder die im Editor gewählte). Eine Wetter-Integration, etwa „Meteorologisk institutt (Met.no)“, muss in HA eingerichtet sein.
- **Standardlayout wiederherstellen:** Die Datei `/config/.storage/lovelace.camper2` wird nur beim allerersten Start angelegt und danach nie überschrieben, damit deine Änderungen Updates überstehen. Zum Zurücksetzen die Datei löschen (oder den Container einmal mit `CAMPER2_RESET=1` starten) und HA neu starten.
- Technik: `mockup/src/cards.js` und `mockup/src/cards/defs.js` (Definitionen), gebaut nach `ha/config/www/camper-cards.js`. Das Standardlayout steht in `mockup/src/cards/layout.js` und landet als `ha/seed/camper2.json` im Image; `ha/seed_dashboards.py` trägt es beim Start ein.

### Tankbuch (Seite Reisen)

Zwei Karten: `camper-fuel-card` (Tankung mit Datum, Kilometerstand, Liter und Preis erfassen, ändern, löschen, als CSV exportieren) und `camper-fuelstats-card` (Verbrauch, Kosten, Preisverlauf, Reichweite, Tripkosten für einen Zeitraum). Die Währung wird pro Tankung gewählt, alle Auswertungen sind in CHF: Entweder wird der bei Revolut abgebuchte CHF-Betrag eingetragen, sonst gilt der EZB-Referenzkurs des Tanktags (api.frankfurter.dev; eine öffentliche Kurshistorie von Revolut wurde nicht gefunden). Ein kleiner Preis wird als Literpreis gelesen, ein großer als Gesamtbetrag (Grenze je Währung, CHF/EUR: 4). Tankgröße: 65 l. Der Verbrauch wird von Volltank zu Volltank berechnet. Die Einträge liegen in Home Assistant (`frontend` System-Daten, Schlüssel `camper_fuel`), Speichern geht nur mit Administratorrechten. Tests: `cd mockup && node --test test/fuel.test.mjs`.

Ein bereits vorhandenes Dashboard bekommt neue Karten nicht automatisch: Bearbeiten > Karte hinzufügen > „Camper“.

Die Lichtszenen-Skripte `script.camper_scene_*` aus `ha/config/packages/camper.yaml` und das Theme **Camper** sind weiterhin vorhanden (für eigene Automationen oder Dashboards).

Dem Image gehören und bei jedem Containerstart aufgefrischt werden: `configuration.yaml`, `dashboards/`, `themes/`, `packages/`, `www/`. Eigene Automationen, Secrets und alles, was in der Oberfläche erstellt wurde, bleibt unberührt.

## HA-MCP: Live-Zugriff auf die Simulation

Im Image steckt die Integration **HA-MCP** (`custom_components/ha_mcp_tools`, Release `v10.0.0.dev4067` von
[homeassistant-ai/ha-mcp](https://github.com/homeassistant-ai/ha-mcp), per SHA-256 festgelegt). Sie läuft im
HA-Core-Container, ein Add-on oder Supervisor ist nicht nötig. Damit kann Claude Dashboards, Automationen, Helfer und
Entitäten der Simulation direkt ändern, ohne Push, Pull und Build. Karten-Code (`camper-cards.js`) steckt weiter im Image.

Einrichtung:

1. `docker compose pull`, dann `docker compose up -d --force-recreate`. Im Log steht `ha_mcp_tools installed: ...`.
2. HA: Einstellungen, Geräte & Dienste, Integration hinzufügen, **HA-MCP** wählen.
3. Zugangsdaten: am besten ein eigener Admin-Benutzer (z. B. `claude-sim`) mit einem langlebigen Token (Profil, Sicherheit).
4. In der Integration den Zugriff **Local network** aktivieren. Sie zeigt eine URL `http://<server-ip>:9584/private_...`.
   Diese URL ist das Passwort. Nicht teilen und den Port 9584 nicht ins Internet freigeben.
5. In Claude einen **neuen** Connector mit eigenem Namen (z. B. `ha-mcp-camper-sim`) mit dieser URL hinzufügen. Den
   bestehenden Heim-HA-Connector nicht ändern.
