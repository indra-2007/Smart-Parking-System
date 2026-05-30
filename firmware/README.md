# SmartPark ESP32-S3 firmware

This sketch is the on-device counterpart of the admin web app. Every parking
node uploads images to the same path layout the dashboard expects.

## Storage layout

```
parking_images/
└── <SLOT_ID>/
    ├── 000001_<LOC>.jpg
    ├── 000002_<LOC>.jpg
    └── …
```

* `SLOT_ID` — set per node in `SmartPark.ino`. **It must match the `code`
  field of a `parking_slots/<id>` document** in Firestore (the admin web
  app creates these via the *Master: wireless box → slot* form).
* `LOC` — 3–4 letter location code (`RVB`, `MAIN`, `EV`, …). Also stored
  on the slot document as `loc_code` so admins and judges can correlate
  filenames to physical zones.
* `000001` — zero-padded sequential index. Persisted in NVS via
  `Preferences`, so reboots do **not** reset the counter.

## Wiring with the admin app

1. Master signs in to the dashboard, opens **RVCE Smart Lot**, and creates
   a slot with `code = SLOT_ID` and `loc_code = LOC`.
2. While physically next to the wireless box, the master clicks
   **Use my current location** — the browser captures GPS and writes
   `location.{lat,lng}` to `parking_slots/<id>`.
3. When the device uploads to `parking_images/<SLOT_ID>/…`, the dashboard
   groups every detection by slot, the campus map plots the GPS pin, and
   the heatmap colors that pin proportionally to detection volume.

## Per-node flashing

Edit `SmartPark.ino` and change two lines per box:

```cpp
#define SLOT_ID  "S001"   // matches parking_slots/<doc>.code
#define LOC_CODE "RVB"    // matches parking_slots/<doc>.loc_code
```

Everything else (Wi-Fi, Firebase creds, camera pin map, VL53L0X gating)
is identical across nodes.
