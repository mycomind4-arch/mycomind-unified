# Bluetooth and BLE Device Engineering

Use for legitimate BLE product development, integration with owner-selected devices, and testing in an authorized lab.

## Protocol model

- GAP covers discovery/advertising roles and connection establishment.
- GATT organizes data into services, characteristics, and descriptors.
- A characteristic has a UUID, properties, permissions, and a value; properties determine whether it can be read, written, notified, or indicated.
- Notifications are unacknowledged at the ATT application level; indications are confirmed. Design clients to handle disconnects and missed updates.
- ATT MTU, connection interval, PHY, data length, and peripheral/central roles affect throughput, latency, and power.
- Bluetooth Classic and BLE are different transports; check the exact chip and profile support before choosing hardware.

## Device integration contract

For every custom GATT service, document:
- Service and characteristic UUIDs (128-bit UUIDs for custom services).
- Characteristic name, purpose, properties, read/write permissions, and expected client role.
- Payload schema, length, units, scaling, signedness, byte order, enum values, and versioning.
- Notification/indication behavior, update cadence, queueing, and back-pressure.
- Connection/reconnection behavior, timeouts, error codes, and graceful disconnect.
- Compatibility behavior when firmware and app versions differ.

Prefer standard adopted profiles/services when they accurately fit the use case. Do not reuse a standard UUID for a custom meaning.

## Firmware design

Use the framework's supported host/controller stack (for Espressif, verify Bluedroid/NimBLE and chip support in the exact ESP-IDF release; for Nordic, use nRF Connect SDK/Zephyr support). Keep application state separate from transport callbacks. Bound queues and buffers. Validate lengths and ranges before parsing. Make operations idempotent where possible. Avoid blocking work in BLE callbacks.

## Host/client testing

1. Identify the owner's selected peripheral and intended role.
2. Discover only the selected device and obtain its documented services.
3. Verify expected service/characteristic UUIDs and properties.
4. Test read/write/notify behavior with known values and boundary cases.
5. Test disconnect/reconnect, peripheral reboot, client sleep/wake, and out-of-range recovery.
6. Measure latency, throughput, and power using the actual board and host.
7. Record device model, OS, adapter, firmware version, and test result.

Do not infer identity or consent from nearby advertisements; avoid retaining unrelated device identifiers. Operate only on owner-selected devices or devices explicitly authorized for the project.

## Audio and mesh

Bluetooth LE Audio, isochronous channels, broadcast audio, and Bluetooth Mesh have distinct stack/controller and certification requirements. Check exact silicon and SDK support before promising them; do not assume a generic BLE-capable chip supports LE Audio.

## References

- https://www.bluetooth.com/specifications/
- https://docs.espressif.com/projects/esp-idf/en/latest/
- https://docs.zephyrproject.org/latest/connectivity/bluetooth/index.html
- https://docs.nordicsemi.com/
