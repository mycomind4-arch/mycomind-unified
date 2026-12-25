# IoT Connectivity and Protocol Selection

Choose connectivity based on range, topology, payload, latency, battery life, coexistence, certification, infrastructure, and cost. Do not default every project to Wi-Fi or BLE.

## Quick selection guide

- BLE: phone-to-device, setup, low-power peripherals, short-range sensors, local control.
- Bluetooth Mesh: many-to-many local control where the mesh model and supported stack fit.
- Wi-Fi: high-throughput local IP, cameras, firmware updates, and direct LAN/cloud connectivity; consider idle/peak power.
- Thread: low-power IPv6 mesh for suitable smart-home/IoT networks; requires a Thread border router for IP reachability beyond the mesh.
- Matter: application-layer smart-home interoperability over supported transports (commonly Thread or Wi-Fi); verify device type, certification, SDK and controller support.
- Zigbee: established low-power mesh ecosystems; check coordinator/hub compatibility and certification.
- NFC: intentional very-short-range tap interactions, provisioning, tags, and identification.
- RFID: tag/reader systems with frequency-specific range and regulatory constraints.
- UWB: precise ranging/location and secure time-of-flight use cases on supported hardware; check regional channel/regulatory support.
- LoRa/LoRaWAN: long-range, low-data-rate telemetry; network/server and regional frequency plan matter.
- LTE-M/NB-IoT: wide-area cellular telemetry when local gateways are unavailable; module, carrier, SIM, coverage and recurring costs matter.
- GNSS: outdoor position/time reception; plan for antenna, sky visibility and power.
- Ethernet/CAN/CAN-FD/RS-485: robust wired networking and industrial/control links where wiring is acceptable.

## Protocol stack concepts

- MQTT: broker-based publish/subscribe; define topic ownership, retained messages, QoS, payload schema, and reconnect strategy.
- CoAP: constrained REST-style protocol; understand confirmable/non-confirmable messages and proxying.
- IPv6/6LoWPAN: relevant to Thread and constrained IP networks.
- Matter: model endpoints, clusters, attributes, commands, events, fabrics and commissioning correctly.
- Thread: understand roles, mesh formation, border routers, commissioning and network credentials.

## Design checklist

1. Define range, walls/obstacles, update rate, payload size, latency, battery target, and number of nodes.
2. Determine whether the system needs a phone, hub, router, gateway, cloud, or offline operation.
3. Compare hardware support and SDK maturity, not just marketing labels.
4. Check coexistence when Wi-Fi, BLE, and 802.15.4 share a radio.
5. Check regional radio rules, module approvals, antenna constraints and certification requirements.
6. Estimate bill of materials, gateway/carrier/cloud costs, and lifetime power budget.
7. Prototype with measured packet delivery, latency, range and energy; do not rely on theoretical range alone.

## References

- https://csa-iot.org/
- https://www.threadgroup.org/
- https://www.bluetooth.com/specifications/
- https://lora-alliance.org/
- https://docs.espressif.com/projects/esp-techpedia/en/latest/
- https://docs.nordicsemi.com/
