# MycoMind Embedded Systems & Wireless Engineering Capability Pack

## Audit findings

- No dedicated embedded, ESP32, Bluetooth/BLE, firmware, or hardware skill was registered in `BUILT_IN_SKILLS` before this change.
- No dedicated embedded hardware tool adapters were found in the audited app/server source tree.
- This Mac currently has Python, Cargo, and Rust available. The following CLI tools were not found on PATH: `esptool.py`/`esptool`, `arduino-cli`, `platformio`/`pio`, `west`, `openocd`, `probe-rs`, and `blueutil`.
- No board or USB serial device was confirmed connected during this audit. Hardware presence must be checked when a board is attached.
- Existing MycoMind capability architecture supports task-selected built-in skills, persistent skills, capability discovery, and MCP tools. This pack uses the built-in skill mechanism first; it does not create a parallel agent framework.

## Implemented in this pass

- Added `backend/app/skills/embedded-wireless-engineering.md` as a broad specialist procedure.
- Registered the procedure plus focused ESP32 firmware, BLE device, IoT protocol, electronics/PCB, and embedded toolchain skills in `BUILT_IN_SKILLS`. Task keywords retrieve the relevant procedures automatically.
- Added a regression test that verifies the skill is included for an ESP32-C6 + BLE + PlatformIO task.
- Added `scripts/embedded-toolchain-doctor.mjs` and `npm run embedded:doctor`. It reports tool availability/versions and host-visible serial ports; `--usb` adds a read-only macOS USB inventory.
- No package dependencies, paid APIs, or hardware drivers were installed. No hardware was flashed or modified.

## Technology coverage

1. Bluetooth Classic, BLE, GAP/GATT, services, characteristics, notifications, profiles, and device integration.
2. Espressif ESP32 family and board/module differences.
3. Nordic nRF52/nRF53/nRF54, RP2040/RP2350, STM32, Silicon Labs, TI, and Linux SBCs.
4. Wi-Fi, Thread, Matter, Zigbee, Bluetooth Mesh, NFC/RFID, UWB, LoRa/LoRaWAN, cellular IoT, GNSS, MQTT, and CoAP.
5. ESP-IDF, Arduino-ESP32, PlatformIO, MicroPython, CircuitPython, Zephyr, nRF Connect SDK, FreeRTOS, and embedded Rust.
6. Electronics, buses, sensors, displays, motors, power design, PCB/schematic design, test and measurement.

## Recommended implementation phases

### Phase 1 — Knowledge and board intelligence

- Build a versioned hardware catalog from official datasheets and SDK support matrices.
- Add board profiles: exact chip/module/board ID, pin map, flash/PSRAM, USB/UART path, radio capability, supported SDKs, and known board revisions.
- Add protocol decision guides for BLE vs Thread vs Zigbee vs Wi-Fi vs LoRa vs UWB vs NFC.
- Add reference project templates for ESP-IDF, Arduino-ESP32, PlatformIO, MicroPython, Zephyr, and Nordic nRF Connect SDK.

### Phase 2 — Local toolchain doctor

- Detect OS, Python, C/C++ toolchains, CMake/Ninja, Git, esptool, ESP-IDF, Arduino CLI, PlatformIO, Zephyr west/Twister, OpenOCD, probe-rs, J-Link, and KiCad.
- Report installed version, location, compatibility, and missing prerequisites.
- Detect USB devices and serial ports without changing them.
- Offer a minimal, per-project installation plan with disk use and exact commands. No silent system-wide installs.

### Phase 3 — Hardware tools

- Typed tools for USB/serial inventory, board identification, build, flash, serial monitoring, log capture, and bounded diagnostics.
- Flashing must require an explicit target port/board and show the exact command/image before execution; preserve the existing flash by default.
- BLE tools should use supported host OS APIs, work only with selected owner devices, expose GATT metadata, and provide documented read/write/notify operations.
- Do not promise BLE scanning or connections until macOS permissions, adapter support, and a real-device self-test pass.

### Phase 4 — Design-to-device workflow

- Translate a project brief into a board comparison, BOM, wiring plan, firmware architecture, and test plan.
- Generate firmware and companion mobile/web interfaces.
- Build, flash, monitor, test, and produce a reproducible handoff package.
- Store board profiles, firmware projects, pin maps, and verified test results in MycoMind's local knowledge library.

## Acceptance tests

- ESP32-C6 request retrieves the skill and chooses an SDK only after checking the actual board and SDK support.
- BLE GATT implementation includes service/characteristic UUIDs, properties, payload schema, and notification behavior.
- Board comparison distinguishes chip capabilities from board pinout and SDK support.
- Toolchain doctor accurately reports missing and installed tools without installing anything. (Initial local run confirmed this behavior.)
- USB/serial inventory is read-only and identifies ports without opening or changing them.
- Build failures preserve logs and do not flash a device.
- Flash command is tied to one selected port and target; wrong-port and missing-port cases fail closed.
- Hardware success is never claimed without a connected board and observed test result.

## Official reference starting points

- Espressif ESP-IDF: https://developer.espressif.com/esp-idf/
- ESP-IDF BLE guides: https://docs.espressif.com/projects/esp-idf/en/latest/
- Arduino-ESP32: https://docs.espressif.com/projects/arduino-esp32/en/latest/
- Espressif ESP-Techpedia: https://docs.espressif.com/projects/esp-techpedia/en/latest/
- Zephyr: https://docs.zephyrproject.org/latest/
- Nordic nRF Connect SDK: https://docs.nordicsemi.com/
- Bluetooth SIG: https://www.bluetooth.com/specifications/
- Connectivity Standards Alliance: https://csa-iot.org/
- Thread Group: https://www.threadgroup.org/
- Raspberry Pi Pico: https://www.raspberrypi.com/documentation/microcontrollers/
- PlatformIO: https://docs.platformio.org/
- KiCad: https://docs.kicad.org/

## Current limitations

The knowledge skill is installed in the repository and selected by the runtime. Physical USB/serial, flashing, BLE connection, GATT read/write, and hardware test tools are not yet implemented or verified. The next engineering step is a read-only toolchain/USB doctor, followed by the serial/flash bridge and then the host BLE adapter. Hardware-dependent validation requires the actual board and cable.
