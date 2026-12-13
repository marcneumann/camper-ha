#!/usr/bin/env python3
"""Registers the editable dashboard "Camper2" in Home Assistant's storage (/config/.storage).

Runs from the entrypoint before Home Assistant starts. It never overwrites a dashboard that already exists,
so changes made in the UI survive updates. To get the default layout back, delete
/config/.storage/lovelace.camper2 (or start the container once with CAMPER2_RESET=1) and restart.
"""
import json
import os

CONFIG = os.environ.get("CONFIG_DIR", "/config")
SEED = os.environ.get("CAMPER2_SEED", "/seed/camper2.json")
STORE = os.path.join(CONFIG, ".storage")
ITEM = {
    "id": "camper2",
    "show_in_sidebar": True,
    "icon": "mdi:van-utility",
    "title": "Camper2",
    "require_admin": False,
    "mode": "storage",
    "url_path": "camper-2",
}


def read(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def write(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    os.replace(tmp, path)


def main():
    if not os.path.exists(SEED):
        print("seed: no", SEED, "- skipped")
        return
    os.makedirs(STORE, exist_ok=True)

    index_path = os.path.join(STORE, "lovelace_dashboards")
    index = read(index_path, None) or {"version": 1, "minor_version": 1, "key": "lovelace_dashboards", "data": {"items": []}}
    items = index.setdefault("data", {}).setdefault("items", [])
    if not any(i.get("id") == ITEM["id"] or i.get("url_path") == ITEM["url_path"] for i in items):
        items.append(dict(ITEM))
        write(index_path, index)
        print("seed: dashboard", ITEM["title"], "registered")

    conf_path = os.path.join(STORE, "lovelace." + ITEM["id"])
    if os.environ.get("CAMPER2_RESET") == "1" or not os.path.exists(conf_path):
        with open(SEED, encoding="utf-8") as f:
            config = json.load(f)
        write(conf_path, {"version": 1, "minor_version": 1, "key": "lovelace." + ITEM["id"], "data": {"config": config}})
        print("seed: default layout written to", conf_path)


if __name__ == "__main__":
    main()
