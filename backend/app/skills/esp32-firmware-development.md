# ESP32 Firmware Engineering

Use this procedure for Espressif ESP32-family firmware, board selection, builds, flashing, and debugging.

## Chip and board selection

Never treat the ESP32 family as one interchangeable chip. Verify the exact SoC, module, DevKit, revision, memory, antenna, USB/UART interface, exposed pins, and power input from the board schematic and datasheet.

Common family distinctions to verify against the current Espressif matrix:
- Original ESP32: Wi-Fi plus Bluetooth Classic and BLE; useful when Classic Bluetooth compatibility matters.
- ESP32-S2: Wi-Fi, but no Bluetooth radio.
- ESP32-S3: Wi-Fi and BLE; strong fit for USB-capable and edge-AI prototypes.
- ESP32-C3: low-cost RISC-V Wi-Fi + BLE platform.
- ESP32-C5: dual-band Wi-Fi 6 plus BLE and 802.15.4 capability; verify exact release/board support.
- ESP32-C6: Wi-Fi 6, BLE, and 802.15.4; useful for Thread/Zigbee/Matter-over-Thread experiments.
- ESP32-H2: BLE and 802.15.4, without Wi-Fi; useful as a low-power Thread/Zigbee radio companion.
- ESP32-P4: high-performance application processor; pair with a suitable connectivity companion when wireless is required.
- C2, C61, H4, S31 and future parts: verify current silicon/SDK status and do not infer from nearby family names.

## Framework selection

- ESP-IDF: default for native Espressif work, component-based projects, precise chip features, production firmware, and diagnostics.
- Arduino-ESP32: quick prototypes and broad library ecosystem; verify supported chip/core combination.
- PlatformIO: project/environment management across supported boards; pin platform and framework versions.
- MicroPython: fast experiments and simple control logic where memory/peripheral support fits.
- ESP-IDF as an Arduino component: use only when the target/core combination requires it.

## Build workflow

1. Record exact board, chip, revision, module, and framework versions.
2. Inspect existing source, `sdkconfig`, partition table, board definitions, dependencies, and Git changes.
3. Check official support matrix and example code for the target chip and selected SDK release.
4. Create a reproducible project with pinned versions, `README`, build instructions, pin table, and test plan.
5. Build before connecting or flashing hardware. Preserve full compiler output and identify the first actionable error.
6. Confirm serial port and chip identity before writing. Never mass-erase or change eFuses as a routine fix.
7. After flashing, capture boot logs and verify the requested behavior with a real peripheral/device.

## Hardware checks

- Confirm 3.3 V logic and board-specific input limits; ESP32 GPIO is not generally 5 V tolerant.
- Check boot-strapping pins, flash/PSRAM pins, USB/JTAG pins, UART mapping, and board-specific pin aliases.
- Calculate regulator headroom and peak Wi-Fi/BLE current, not just deep-sleep current.
- Keep antenna keep-out and module layout guidance intact.
- Choose partition sizes deliberately for OTA, filesystem, and application requirements.

## Debugging

Capture the exact chip ID, board, SDK version, build command, serial port, baud rate, boot log, reset reason, and reproduction steps. Separate compile errors, boot failures, brownouts, watchdog resets, peripheral wiring issues, and radio interoperability issues. Change one variable at a time.

## References

- https://developer.espressif.com/esp-idf/
- https://docs.espressif.com/projects/esp-idf/en/latest/
- https://docs.espressif.com/projects/arduino-esp32/en/latest/
- https://docs.espressif.com/projects/esp-techpedia/en/latest/
