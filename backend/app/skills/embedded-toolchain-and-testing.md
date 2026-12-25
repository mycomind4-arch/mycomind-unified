# Embedded Toolchains, Debugging and Test Automation

Use this procedure to build a reliable local development workflow for embedded targets.

## Detect before installing

Run `npm run embedded:doctor -- --json`. On macOS, add `--usb` to inspect the USB device tree. This is read-only. Review the exact missing tools and SDK versions before proposing an installation. Keep toolchains project-scoped where practical and report disk/network requirements.

## Tool families

- Espressif: Python, esptool, ESP-IDF, idf.py, CMake, Ninja, target compiler, OpenOCD where supported.
- Arduino: Arduino CLI, pinned core, board package, library dependencies.
- PlatformIO: CLI, pinned platform/framework, board identifier and environments.
- Zephyr: west, Zephyr SDK/toolchain, board target, Twister tests.
- Nordic: nRF Connect SDK, west, toolchain manager/IDE as appropriate, J-Link or supported debug probe.
- RP2040/RP2350: Pico SDK or MicroPython/CircuitPython tooling, UF2 workflow and supported debug adapter.
- STM32: STM32Cube tools/IDE or supported GCC/CMake workflow, OpenOCD/ST-Link/J-Link where appropriate.
- Hardware design: KiCad CLI/GUI, datasheet library, BOM and manufacturing checks.

## Project reproducibility

Pin framework and platform versions. Store board ID, compiler version, SDK config, partition layout, dependencies, build flags and flash parameters. Keep secrets and local absolute paths out of shared source. Document clean build and recovery procedures.

## Test layers

1. Static checks and formatting.
2. Unit tests for pure logic and protocol payload encoding/decoding.
3. Host-side tests using mocks or simulators for peripheral state machines.
4. Firmware build for the exact target.
5. Flash and boot on one explicitly selected board.
6. Serial log verification and peripheral functional checks.
7. Radio integration tests with the owner's selected peer device.
8. Long-duration, reconnect, sleep/wake, power and environmental tests as relevant.

## Failure diagnosis

Capture command, exit code, tool version, target, board revision, compiler output, serial log, reset reason, power measurements and reproduction steps. Distinguish a successful compile from successful flashing and actual hardware behavior. Preserve complete logs; identify the earliest meaningful error rather than patching the last cascading message.

## Hardware execution boundaries

- Build first; never flash after a failed build.
- Require an explicit target port and board before any write operation.
- Keep erase/mass-erase/eFuse operations out of routine workflows.
- Do not bulk-flash or automatically select a device based on a guessed port.
- No hardware connected means build/simulation-only validation; report that limitation.
- Do not install software or alter system-wide settings silently.

## References

- https://docs.espressif.com/projects/esp-idf/en/latest/
- https://docs.zephyrproject.org/latest/
- https://docs.nordicsemi.com/
- https://docs.platformio.org/
- https://docs.kicad.org/
