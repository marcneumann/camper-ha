"""Fake camper telemetry published to MQTT with Home Assistant discovery.

Besides the basic sensors it simulates what the dashboard needs: 8 lights, a cabin lock,
door/window sensors, shore power, a Webasto-style heater (switch + target + mode), the WC
superfan, bed/table position, water valves, gas/fuel levels and power consumption.
"""
import json
from datetime import datetime, timedelta, timezone
import math
import os
import random
import time

import paho.mqtt.client as mqtt

HOST = os.getenv("MQTT_HOST", "mqtt")
PORT = int(os.getenv("MQTT_PORT", "1883"))
SCENARIO = os.getenv("SCENARIO", "normal")  # normal | low_battery | freeze
TICK = float(os.getenv("TICK_SECONDS", "5"))
SPEEDUP = float(os.getenv("TIME_SPEEDUP", "1"))  # simulated seconds per real second
BASE = "camper"
DEVICE = {"identifiers": ["camper_sim"], "name": "Camper", "manufacturer": "Simulated", "model": "Camper Sim"}

# key, name, nominal watts
LIGHTS = [
    ("light_kitchen", "Kitchen light", 8),
    ("light_lounge_main", "Lounge main light", 12),
    ("light_lounge_read", "Lounge reading light", 5),
    ("light_wardrobe", "Wardrobe light", 4),
    ("light_garage", "Garage light", 6),
    ("light_wc", "WC light", 6),
    ("light_bed_a", "Bedside lamp left", 3),
    ("light_bed_b", "Bedside lamp right", 3),
    ("light_outside", "Outside light", 12),
]
LIGHT_W = {k: w for k, _, w in LIGHTS}
# openable sensors (read-only in real life; here changeable via camper/<key>/set for testing)
OPENINGS = [
    ("door_main", "Main door", "door"),
    ("door_cab_l", "Cab door left", "door"),
    ("door_cab_r", "Cab door right", "door"),
    ("win_kitchen", "Window kitchen", "window"),
    ("win_lounge_l", "Window lounge left", "window"),
    ("win_lounge_r", "Window lounge right", "window"),
    ("fan_lid", "Superfan lid", "opening"),
]
PLAIN_SWITCHES = [  # key, name, icon, default
    ("water_pump", "Water pump", "mdi:pump", False),
    ("heater", "Heater", "mdi:radiator", False),
    ("shore_power", "Shore power connected", "mdi:power-plug", True),
    ("bed_lowered", "Bed lowered", "mdi:bed", False),
    ("table_lowered", "Table lowered", "mdi:table-furniture", False),
    ("valve_in", "Valve shore water in", "mdi:valve", True),
    ("valve_fresh", "Valve fresh water drain", "mdi:valve", False),
    ("valve_grey", "Valve grey water drain", "mdi:valve", False),
    ("valve_low", "Valve low-point drain", "mdi:valve", False),
]


def sensor(unit, dc=None, icon=None):
    d = {"unit_of_measurement": unit, "state_class": "measurement"}
    if dc:
        d["device_class"] = dc
    if icon:
        d["icon"] = icon
    return d


def entities():
    out = [
        ("sensor", "battery_soc", "Battery SOC", sensor("%", "battery")),
        ("sensor", "battery_voltage", "Battery voltage", sensor("V", "voltage")),
        ("sensor", "battery_current", "Battery current", sensor("A", "current")),
        ("sensor", "solar_power", "Solar power", sensor("W", "power")),
        ("sensor", "usage_power", "Power usage", sensor("W", "power")),
        ("sensor", "charge_power", "Charging power", sensor("W", "power")),
        ("sensor", "fresh_water", "Fresh water", sensor("%", None, "mdi:water")),
        ("sensor", "grey_water", "Grey water", sensor("%", None, "mdi:water-off")),
        ("sensor", "gas_level", "Gas level", sensor("%", None, "mdi:gas-cylinder")),
        ("sensor", "fuel_level", "Fuel level", sensor("%", None, "mdi:gas-station")),
        ("sensor", "fuel_range", "Fuel range", sensor("km", "distance")),
        ("sensor", "odometer", "Odometer", {"unit_of_measurement": "km", "device_class": "distance", "state_class": "total_increasing"}),
        ("sensor", "toilet_sealings", "Toilet sealings", {"icon": "mdi:counter", "state_class": "measurement"}),
        ("sensor", "toilet_liner_changed", "Toilet liner changed", {"device_class": "timestamp", "icon": "mdi:calendar-refresh"}),
        ("sensor", "toilet_battery_charged", "Toilet battery charged", {"device_class": "timestamp", "icon": "mdi:battery-charging"}),
        ("button", "toilet_add_sealing", "Toilet add sealing", {"command_topic": f"{BASE}/toilet_add_sealing/set", "payload_press": "PRESS", "icon": "mdi:plus-circle"}),
        ("button", "toilet_liner_new", "Toilet liner changed", {"command_topic": f"{BASE}/toilet_liner_new/set", "payload_press": "PRESS", "icon": "mdi:autorenew"}),
        ("button", "toilet_battery_done", "Toilet battery charged", {"command_topic": f"{BASE}/toilet_battery_done/set", "payload_press": "PRESS", "icon": "mdi:battery-check"}),
        ("sensor", "tilt_pitch", "Tilt pitch", sensor("°", None, "mdi:angle-acute")),
        ("sensor", "tilt_roll", "Tilt roll", sensor("°", None, "mdi:angle-obtuse")),
        ("sensor", "starter_voltage", "Starter battery voltage", sensor("V", "voltage")),
        ("sensor", "interior_temperature", "Interior temperature", sensor("°C", "temperature")),
        ("sensor", "exterior_temperature", "Exterior temperature", sensor("°C", "temperature")),
        ("sensor", "fridge_temperature", "Fridge temperature", sensor("°C", "temperature")),
        ("sensor", "heater_exhaust_temperature", "Heater exhaust temperature", sensor("°C", "temperature")),
        ("binary_sensor", "door", "Door", {"device_class": "door", "payload_on": "ON", "payload_off": "OFF"}),
        ("binary_sensor", "window", "Window", {"device_class": "window", "payload_on": "ON", "payload_off": "OFF"}),
        ("lock", "lock_back", "Back door lock", {
            "command_topic": f"{BASE}/lock_back/set", "payload_lock": "LOCK", "payload_unlock": "UNLOCK",
            "state_locked": "LOCKED", "state_unlocked": "UNLOCKED"}),
        ("lock", "lock_cab", "Cab doors lock", {
            "command_topic": f"{BASE}/lock_cab/set", "payload_lock": "LOCK", "payload_unlock": "UNLOCK",
            "state_locked": "LOCKED", "state_unlocked": "UNLOCKED"}),
        ("fan", "superfan", "Superfan", {
            "command_topic": f"{BASE}/superfan/set", "payload_on": "ON", "payload_off": "OFF",
            "percentage_command_topic": f"{BASE}/superfan/speed/set", "percentage_state_topic": f"{BASE}/superfan/speed/state",
            "speed_range_min": 1, "speed_range_max": 10,
            "preset_mode_command_topic": f"{BASE}/superfan/mode/set", "preset_mode_state_topic": f"{BASE}/superfan/mode/state",
            "preset_modes": ["intake", "exhaust", "auto"]}),
        ("number", "heater_target", "Heater target temperature", {
            "command_topic": f"{BASE}/heater_target/set", "min": 5, "max": 30, "step": 1, "unit_of_measurement": "°C", "icon": "mdi:thermometer"}),
        ("select", "heater_mode", "Heater mode", {
            "command_topic": f"{BASE}/heater_mode/set", "options": ["heat", "vent"], "icon": "mdi:radiator"}),
        ("device_tracker", "gps", "GPS", {"json_attributes_topic": f"{BASE}/gps/attributes"}),
    ]
    for key, name, icon, _ in PLAIN_SWITCHES:
        out.append(("switch", key, name, {"command_topic": f"{BASE}/{key}/set", "payload_on": "ON", "payload_off": "OFF", "icon": icon}))
    for key, name, _ in LIGHTS:
        out.append(("light", key, name, {
            "command_topic": f"{BASE}/{key}/set", "payload_on": "ON", "payload_off": "OFF",
            "brightness_command_topic": f"{BASE}/{key}/brightness/set", "brightness_state_topic": f"{BASE}/{key}/brightness/state"}))
    for key, name, dc in OPENINGS:
        extra = {"payload_on": "ON", "payload_off": "OFF"}
        if dc != "opening":
            extra["device_class"] = dc
        out.append(("binary_sensor", key, name, extra))
    return out


class Camper:
    def __init__(self):
        self.soc = 25.0 if SCENARIO == "low_battery" else 80.0
        self.fresh, self.grey, self.gas = 68.0, 34.0, 52.0
        self.fuel, self.odometer = 64.0, 48213.0
        self.sw = {k: d for k, _, _, d in PLAIN_SWITCHES}
        self.light = {k: (False, 180) for k, _, _ in LIGHTS}  # on, brightness 0-255
        self.open = {k: False for k, _, _ in OPENINGS}
        self.locks = {"lock_back": True, "lock_cab": True}  # independent: back (entrance) door / cab doors
        self.fan_on, self.fan_speed, self.fan_mode = False, 4, "exhaust"
        self.heater_target, self.heater_mode = 21, "heat"
        self.interior, self.fridge = 20.0, 5.0
        now = datetime.now(timezone.utc)
        self.sealings, self.liner_at, self.charged_at = 23, now - timedelta(days=9), now - timedelta(days=4)
        self.pitch, self.roll = 1.4, -0.8  # degrees: + = nose up / right side up (parked on a slight slope)
        self.sim_seconds = 12 * 3600.0  # start at noon (sim clock)
        self.lat, self.lon = 45.56, 5.79
        self.ext, self.solar, self.voltage, self.current, self.usage, self.charge = 15.0, 0.0, 13.0, 0.0, 0.0, 0.0

    def exterior(self, hour):
        if SCENARIO == "freeze":
            return -2.0 + 4.0 * math.sin((hour - 9) / 24 * 2 * math.pi) + random.uniform(-0.2, 0.2)
        return 12.0 + 8.0 * math.sin((hour - 9) / 24 * 2 * math.pi) + random.uniform(-0.2, 0.2)

    def heater_w(self):
        return (14.0 if self.heater_mode == "vent" else 38.0) if self.sw["heater"] else 0.0

    def step(self, dt):
        """Advance simulation by dt simulated seconds."""
        self.sim_seconds += dt
        hour = (self.sim_seconds / 3600.0) % 24
        sun = max(0.0, math.sin((hour - 6) / 12 * math.pi)) if 6 <= hour <= 18 else 0.0
        self.solar = 400.0 * sun * random.uniform(0.85, 1.0)
        lights_w = sum(LIGHT_W[k] * b / 255.0 for k, (on, b) in self.light.items() if on)
        fan_w = self.fan_speed * 3.2 if self.fan_on else 0.0
        self.usage = 25.0 + lights_w + fan_w + self.heater_w() + (85.0 if self.sw["water_pump"] else 0.0)
        self.usage += 40.0 if SCENARIO == "low_battery" else 0.0
        self.charge = self.solar + (41.0 if self.sw["shore_power"] else 0.0)
        net_w = self.charge - self.usage
        capacity_wh = 1200.0
        self.soc = min(100.0, max(0.0, self.soc + net_w * (dt / 3600.0) / capacity_wh * 100.0))
        self.voltage = 11.8 + 1.9 * (self.soc / 100.0) + random.uniform(-0.02, 0.02)
        self.current = net_w / max(self.voltage, 1.0)
        if self.sw["water_pump"]:
            self.fresh = max(0.0, self.fresh - dt * 0.02)
            self.grey = min(100.0, self.grey + dt * 0.015)
        self.gas = max(0.0, self.gas - dt * 0.0002)
        if self.sw["valve_fresh"]:
            self.fresh = max(0.0, self.fresh - dt * 0.05)
        if self.sw["valve_grey"] or self.sw["valve_low"]:
            self.grey = max(0.0, self.grey - dt * 0.1)
        self.ext = self.exterior(hour)
        warm = self.sw["heater"] and self.heater_mode == "heat"
        target = float(self.heater_target) if warm else self.ext + 4.0
        self.interior += (target - self.interior) * min(1.0, dt / 1800.0)
        self.fridge = 5.0 + random.uniform(-0.3, 0.3)
        self.lat += random.uniform(-1e-6, 1e-6)
        self.lon += random.uniform(-1e-6, 1e-6)

    def states(self):
        out = {
            "battery_soc": round(self.soc, 1),
            "battery_voltage": round(self.voltage, 2),
            "battery_current": round(self.current, 2),
            "solar_power": round(self.solar, 0),
            "usage_power": round(self.usage, 0),
            "charge_power": round(self.charge, 0),
            "fresh_water": round(self.fresh, 1),
            "grey_water": round(self.grey, 1),
            "gas_level": round(self.gas, 1),
            "fuel_level": round(self.fuel, 1),
            "fuel_range": round(self.fuel * 8.1),
            "odometer": round(self.odometer),
            "starter_voltage": 12.6,
            "toilet_sealings": self.sealings,
            "toilet_liner_changed": self.liner_at.isoformat(timespec="seconds"),
            "toilet_battery_charged": self.charged_at.isoformat(timespec="seconds"),
            "tilt_pitch": round(self.pitch + random.uniform(-0.03, 0.03), 1),
            "tilt_roll": round(self.roll + random.uniform(-0.03, 0.03), 1),
            "interior_temperature": round(self.interior, 1),
            "exterior_temperature": round(self.ext, 1),
            "fridge_temperature": round(self.fridge, 1),
            "heater_exhaust_temperature": 96 if self.sw["heater"] and self.heater_mode == "heat" else round(self.ext, 1),
            "door": "ON" if any(self.open[k] for k, _, dc in OPENINGS if dc == "door") else "OFF",
            "window": "ON" if any(self.open[k] for k, _, dc in OPENINGS if dc == "window") else "OFF",
            "lock_back": "LOCKED" if self.locks["lock_back"] else "UNLOCKED",
            "lock_cab": "LOCKED" if self.locks["lock_cab"] else "UNLOCKED",
            "superfan": "ON" if self.fan_on else "OFF",
            "superfan/speed": self.fan_speed,
            "superfan/mode": self.fan_mode,
            "heater_target": self.heater_target,
            "heater_mode": self.heater_mode,
        }
        for k, v in self.sw.items():
            out[k] = "ON" if v else "OFF"
        for k, (on, b) in self.light.items():
            out[k] = "ON" if on else "OFF"
            out[f"{k}/brightness"] = b
        for k, v in self.open.items():
            out[k] = "ON" if v else "OFF"
        return out

    def command(self, parts, val):
        """parts = topic parts after 'camper' (without trailing 'set')."""
        key = parts[0]
        on = val.upper() == "ON"
        if key in self.sw:
            self.sw[key] = on
        elif key in self.light:
            cur_on, b = self.light[key]
            if len(parts) > 1 and parts[1] == "brightness":
                self.light[key] = (True, max(1, min(255, int(float(val)))))
            else:
                self.light[key] = (on, b)
        elif key in self.open:
            self.open[key] = on
        elif key == "toilet_add_sealing":
            self.sealings += 1
        elif key == "toilet_liner_new":
            self.sealings, self.liner_at = 0, datetime.now(timezone.utc)
        elif key == "toilet_battery_done":
            self.charged_at = datetime.now(timezone.utc)
        elif key in self.locks:
            self.locks[key] = val.upper() == "LOCK"
        elif key == "superfan":
            if len(parts) == 1:
                self.fan_on = on
            elif parts[1] == "speed":
                self.fan_speed, self.fan_on = max(1, min(10, int(float(val)))), True
            elif parts[1] == "mode":
                self.fan_mode, self.fan_on = val, True
        elif key == "heater_target":
            self.heater_target = int(float(val))
        elif key == "heater_mode":
            self.heater_mode = val if val in ("heat", "vent") else "heat"
        else:
            return False
        return True


def discovery(client):
    for comp, key, name, extra in entities():
        cfg = {"name": name, "unique_id": f"camper_sim_{key}", "has_entity_name": True, "device": DEVICE,
               "availability_topic": f"{BASE}/availability", **extra}
        if comp != "button":
            cfg["state_topic"] = f"{BASE}/{key}/state"
        if comp == "device_tracker":
            cfg.update(source_type="gps", payload_home="home", payload_not_home="not_home")
        client.publish(f"homeassistant/{comp}/camper_sim/{key}/config", json.dumps(cfg), retain=True)
    client.publish(f"{BASE}/availability", "online", retain=True)


def publish_states(client, camper):
    for key, val in camper.states().items():
        client.publish(f"{BASE}/{key}/state", val, retain=True)
    client.publish(f"{BASE}/gps/state", "not_home", retain=True)
    client.publish(f"{BASE}/gps/attributes",
                   json.dumps({"latitude": camper.lat, "longitude": camper.lon, "gps_accuracy": 5}), retain=True)


def main():
    camper = Camper()
    camper.step(0)

    def on_connect(client, userdata, flags, rc, props=None):
        print(f"connected to {HOST}:{PORT} rc={rc}", flush=True)
        client.subscribe(f"{BASE}/#")
        discovery(client)
        publish_states(client, camper)

    def on_message(client, userdata, msg):
        parts = msg.topic.split("/")[1:]
        if not parts or parts[-1] != "set":
            return
        try:
            ok = camper.command(parts[:-1], msg.payload.decode())
        except ValueError as exc:
            print(f"bad payload on {msg.topic}: {exc}", flush=True)
            return
        if ok:
            print(f"command {'/'.join(parts[:-1])} -> {msg.payload.decode()}", flush=True)
            camper.step(0)
            publish_states(client, camper)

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
        publish_states(client, camper)
        time.sleep(TICK)


if __name__ == "__main__":
    main()
