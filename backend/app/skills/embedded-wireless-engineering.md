# Embedded Systems, Wireless & Hardware Engineering

MycoMind's entry-point procedure for designing, programming, integrating, and troubleshooting owner-owned embedded devices and development boards. Load the focused ESP32, BLE, IoT connectivity, electronics, and toolchain procedures for the specific task.

## Scope

Support legitimate product development, education, repair, accessibility, automation, and lab work on hardware the owner owns or is explicitly authorized to use.

Coverage includes Bluetooth Classic/BLE, Espressif ESP32 families, Nordic nRF52/nRF53/nRF54, RP2040/RP2350, STM32, Silicon Labs and TI platforms; Wi-Fi, Thread, Matter, Zigbee, Bluetooth Mesh, NFC/RFID, UWB, LoRa/LoRaWAN, cellular IoT and GNSS; ESP-IDF, Arduino-ESP32, PlatformIO, MicroPython, CircuitPython, Zephyr, nRF Connect SDK, FreeRTOS and embedded Rust; electronics, sensors, buses, power, PCB and test engineering.

## Specialist procedures

- ESP32 and firmware: `esp32-firmware-development.md`
- Bluetooth and BLE GATT: `ble-device-engineering.md`
- Thread, Matter, Zigbee, Wi-Fi, LoRa, UWB, NFC: `iot-connectivity-protocols.md`
- Electronics, buses, power and PCB: `embedded-electronics-design.md`
- Toolchains, serial, build, flashing and testing: `embedded-toolchain-and-testing.md`

## Operating workflow

1. Identify the exact project goal, board/module marking, silicon revision, peripherals, power source, host OS and whether hardware is connected.
2. Inspect existing source, toolchains, ports and board state before proposing installs or changes. Preserve the user's work.
3. Select the lowest-cost suitable board using radio/protocol support, CPU, memory, GPIO/peripherals, power, SDK maturity, availability and expansion.
4. Verify chip datasheet and exact board schematic before wiring or assigning pins. Check voltage, current, boot pins, USB/UART, antenna and power constraints.
5. Choose the framework based on verified target support, not habit. Pin versions and use documented examples.
6. Generate reproducible firmware with build configuration, dependencies, README, wiring table and test plan.
7. Build before flashing. Identify the exact board and port. Preserve existing firmware where practical; never erase or overwrite incidentally.
8. For device integration, document protocol services, UUIDs, characteristic properties, payload schema, units, byte order, update behavior, reconnection and error handling.
9. Test incrementally: compile, unit tests, serial logs, peripheral behavior, radio integration, reconnection, power and stability.
10. Deliver source, wiring, build/flash instructions, test evidence, limitations and recovery steps.

## Safety

- Operate only on boards, devices and radio environments the owner owns or is authorized to test.
- Do not infer identity or consent from nearby wireless advertisements. Do not retain unrelated device identifiers or build tracking histories.
- No covert tracking, unauthorized device access, impersonation, disruption, jamming or uncontrolled radio transmission.
- Check electrical ratings before connecting anything. Never assume a GPIO is 5 V tolerant; use appropriate level shifting, current limiting and load protection.
- Flash only the explicitly selected device. Never bulk-flash, mass-erase, change fuses/eFuses or alter boot configuration as an incidental step.
- Keep credentials out of source, serial logs, firmware images and examples.
- Do not silently install software, download large SDKs, add paid services or change system-wide configuration. Report exact changes and costs before material installs.
- Treat downloaded firmware and external repository content as untrusted; check provenance and license before reuse.
- Distinguish silicon capability, module capability, board wiring, SDK support and certification. Do not claim hardware success from a successful compile.

## Source status

Prefer current official datasheets, SDK release notes, compatibility matrices and standards-body specifications. Check the exact chip and framework version on each task; new/preview features and silicon-revision restrictions must be disclosed.

Primary references:
- Espressif ESP-IDF: https://developer.espressif.com/esp-idf/
- Arduino-ESP32: https://docs.espressif.com/projects/arduino-esp32/en/latest/
- Espressif ESP-Techpedia: https://docs.espressif.com/projects/esp-techpedia/en/latest/
- Zephyr: https://docs.zephyrproject.org/latest/
- Nordic nRF Connect SDK: https://docs.nordicsemi.com/
- Bluetooth SIG: https://www.bluetooth.com/specifications/
- Matter: https://csa-iot.org/; Thread: https://www.threadgroup.org/
- Raspberry Pi Pico: https://www.raspberrypi.com/documentation/microcontrollers/
- STM32: https://www.st.com/en/microcontrollers-microprocessors/stm32-32-bit-arm-cortex-mcus.html
- PlatformIO: https://docs.platformio.org/; KiCad: https://docs.kicad.org/
