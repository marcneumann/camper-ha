"""Fake camper telemetry published to MQTT with Home Assistant discovery."""
import json
import math
import os
import random
import time
from datetime import datetime

import paho.mqtt.client as mqtt

HOST = os.getenv("MQTT_HOST", "mqtt")
PORT = int(os.getenv("MQTT_PORT", "1883"))
SCENARIO = os.getenv("SCENARIO", "normal")  # normal | low_battery | freeze
TICK = float(os.getenv("TICK_SECONDS", "5"))
SPEEDUP = float(os.getenv("TIME_SPEEDUP", "1"))  # simulated seconds per real second
BASE = "camper"
DEVICE = {
    "identifiers": ["camper_sim"],
    "name": "Camper",
    "manufacturer": "Simulated",
    "model": "Camper Sim",
}

# (component, key, name, extra config)
ENTITIES = [
    ("sensor", "battery_soc", "Battery SOC", {"unit_of_measurement": "%", "device_class": "battery", "state_class": "measurement"}),
    ("sensor", "battery_voltage", "Battery voltage", {"unit_of_measurement": "V", "device_class": "voltage", "state_class": "measurement"}),
    ("sensor", "battery_current", "Battery current", {"unit_of_measurement": "A", "device_class": "current", "state_class": "measurement"}),
    ("sensor", "solar_power", "Solar power", {"unit_of_measurement": "W", "device_class": "power", "state_class": "measurement"}),
    ("sensor", "fresh_water", "Fresh water", {"unit_of_measurement": "%", "state_class": "measurement", "icon": "mdi:water"}),
    ("sensor", "grey_water", "Grey water", {"unit_of_measurement": "%", "state_class": "measurement", "icon": "mdi:water-off"}),
    ("sensor", "interior_temperature", "Interior temperature", {"unit_of_measurement": "°C", "device_class": "temperature", "state_class": "measurement"}),
    ("sensor", "exterior_temperature", "Exterior temperature", {"unit_of_measurement": "°C", "device_class": "temperature", "state_class": "measurement"}),
    ("sensor", "fridge_temperature", "Fridge temperature", {"unit_of_measurement": "°C", "device_class": "temperature", "state_class": "measurement"}),
    ("binary_sensor", "door", "Door", {"device_class": "door", "payload_on": "ON", "payload_off": "OFF"}),
    ("binary_sensor", "window", "Window", {"device_class": "window", "payload_on": "ON", "payload_off": "OFF"}),
    ("switch", "water_pump", "Water pump", {"command_topic": f"{BASE}/water_pump/set", "payload_on": "ON", "payload_off": "OFF", "icon": "mdi:pump"}),
    ("switch", "heater", "Heater", {"command_topic": f"{BASE}/heater/set", "payload_on": "ON", "payload_off": "OFF", "icon": "mdi:radiator"}),
    ("device_tracker", "gps", "GPS", {"json_attributes_topic": f"{BASE}/gps/attributes"}),
]


class Camper:
    def __init__(self):
        self.soc = 25.0 if SCENARIO == "low_battery" else 80.0
        self.fresh = 100.0
        self.grey = 0.0
        self.pump = False
        self.heater = False
        self.door = False
        self.window = False
        self.interior = 20.0
        self.fridge = 5.0
        self.sim_seconds = 12 * 3600.0  # start at noon (sim clock)
        self.lat, self.lon = 47.3769, 8.5417

    def exterior(self, hour):
        if SCENARIO == "freeze":
            return -2.0 + 4.0 * math.sin((hour - 9) / 24 * 2 * math.pi) + random.uniform(-0.2, 0.2)
        return 12.0 + 8.0 * math.sin((hour - 9) / 24 * 2 * math.pi) + random.uniform(-0.2, 0.2)

    def step(self, dt):
        """Advance simulation by dt simulated seconds."""
        self.sim_seconds += dt
        hour = (self.sim_seconds / 3600.0) % 24
        # Solar: bell curve between 6h and 18h, 0 at night, 400 W peak.
        sun = max(0.0, math.sin((hour - 6) / 12 * math.pi)) if 6 <= hour <= 18 else 0.0
        self.solar = 400.0 * sun * random.uniform(0.85, 1.0)
        load = 25.0 + (80.0 if self.pump else 0.0) + (150.0 if self.heater else 0.0)
        load += 40.0 if SCENARIO == "low_battery" else 0.0
        net_w = self.solar - load
        capacity_wh = 1200.0  # ~100 Ah @ 12 V
        self.soc = min(100.0, max(0.0, self.soc + net_w * (dt / 3600.0) / capacity_wh * 100.0))
        self.voltage = 11.8 + 1.9 * (self.soc / 100.0) + random.uniform(-0.02, 0.02)
        self.current = net_w / max(self.voltage, 1.0)
        if self.pump:
            self.fresh = max(0.0, self.fresh - dt * 0.02)
            self.grey = min(100.0, self.grey + dt * 0.015)
        self.ext = self.exterior(hour)
        target = 21.0 if self.heater else self.ext + 4.0
        self.interior += (target - self.interior) * min(1.0, dt / 1800.0)
        self.fridge = 5.0 + random.uniform(-0.3, 0.3)
        self.lat += random.uniform(-1e-6, 1e-6)
        self.lon += random.uniform(-1e-6, 1e-6)
        if random.random() < 0.02:
            self.door = not self.door
        if random.random() < 0.01:
            self.window = not self.window

    def states(self):
        return {
            "battery_soc": round(self.soc, 1),
            "battery_voltage": round(self.voltage, 2),
            "battery_current": round(self.current, 2),
            "solar_power": round(self.solar, 0),
            "fresh_water": round(self.fresh, 1),
            "grey_water": round(self.grey, 1),
            "interior_temperature": round(self.interior, 1),
            "exterior_temperature": round(self.ext, 1),
            "fridge_temperature": round(self.fridge, 1),
            "door": "ON" if self.door else "OFF",
            "window": "ON" if self.window else "OFF",
            "water_pump": "ON" if self.pump else "OFF",
            "heater": "ON" if self.heater else "OFF",
        }


def discovery(client):
    for comp, key, name, extra in ENTITIES:
        cfg = {
            "name": name,
            "unique_id": f"camper_sim_{key}",
            "has_entity_name": True,
            "device": DEVICE,
            "availability_topic": f"{BASE}/availability",
            **extra,
        }
        if comp != "device_tracker":
            cfg["state_topic"] = f"{BASE}/{key}/state"
        else:
            cfg["source_type"] = "gps"
            cfg["state_topic"] = f"{BASE}/{key}/state"
            cfg["payload_home"] = "home"
            cfg["payload_not_home"] = "not_home"
        client.publish(f"homeassistant/{comp}/camper_sim/{key}/config", json.dumps(cfg), retain=True)
    client.publish(f"{BASE}/availability", "online", retain=True)


def main():
    camper = Camper()
    camper.step(0)

    def on_connect(client, userdata, flags, rc, props=None):
        print(f"connected to {HOST}:{PORT} rc={rc}", flush=True)
        client.subscribe(f"{BASE}/+/set")
        discovery(client)

    def on_message(client, userdata, msg):
        key = msg.topic.split("/")[1]
        on = msg.payload.decode().upper() == "ON"
        if key == "water_pump":
            camper.pump = on
        elif key == "heater":
            camper.heater = on
        print(f"command {key} -> {on}", flush=True)
        client.publish(f"{BASE}/{key}/state", "ON" if on else "OFF", retain=True)

    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
    client.will_set(f"{BASE}/availability", "offline", retain=True)
    client.on_connect = on_connect
    client.on_message = on_message

    while True:
        try:
            client.connect(HOST, PORT, 60)
            break
        except OSError as exc:
            print(f"waiting for broker: {exc}", flush=True)
            time.sleep(3)
    client.loop_start()

    while True:
        camper.step(TICK * SPEEDUP)
        for key, val in camper.states().items():
            client.publish(f"{BASE}/{key}/state", val, retain=True)
        client.publish(f"{BASE}/gps/state", "not_home", retain=True)
        client.publish(
            f"{BASE}/gps/attributes",
            json.dumps({"latitude": camper.lat, "longitude": camper.lon, "gps_accuracy": 5}),
            retain=True,
        )
        time.sleep(TICK)


if __name__ == "__main__":
    main()
