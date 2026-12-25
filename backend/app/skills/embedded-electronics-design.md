# Embedded Electronics and Hardware Design

Use for circuit selection, wiring, sensor integration, board bring-up, and PCB planning.

## Digital interfaces

- GPIO: check direction, drive strength, pull-up/down, boot straps, interrupt capability and voltage limits.
- I2C: confirm address, pull-ups, bus capacitance, voltage domain, clock rate, and multi-device address conflicts.
- SPI: confirm mode (CPOL/CPHA), clock, bit order, chip-select behavior, bus sharing and maximum frequency.
- UART: confirm voltage, TX/RX crossover, baud, flow control, logic levels and USB-UART bridge.
- USB: distinguish USB device/host/OTG, native USB from USB-to-UART bridges, connector wiring and power path.
- CAN/CAN-FD and RS-485: include the correct transceiver, topology, termination, biasing, cable and isolation where needed.

## Analog and control

- ADC: verify input range, reference, resolution, attenuation, sampling rate, source impedance and calibration.
- DAC/PWM: verify resolution, frequency, filtering and load requirements.
- Sensors: record supply, interface, address, units, calibration, sampling and environmental limits.
- Motors/solenoids/relays: use suitable drivers, flyback protection, current limits and separate power paths as required.
- Displays: check controller, resolution, interface, backlight current, timing and library support.

## Power and layout

- Calculate average and peak current, startup/inrush, radio bursts, sleep current, regulator efficiency and thermal rise.
- Select battery chemistry and charger/protection appropriate to the application; never assume a generic Li-ion charging circuit is suitable.
- Check regulator input/output range, dropout, transient response, heat dissipation and decoupling.
- Verify logic voltage compatibility. Never assume a 5 V signal is safe for a 3.3 V MCU input.
- Use the exact board schematic and datasheet for pin mapping. Account for boot pins, flash, PSRAM, debug, USB and radio functions.
- Follow module antenna keep-out, ground plane, RF routing and enclosure guidance.

## PCB workflow

Create requirements, block diagram, schematic, pin map, power tree, BOM, layout constraints, manufacturing outputs, and bring-up plan. Use KiCad where practical. Check footprints, pin numbering, polarity, clearances, creepage where relevant, mounting, connector orientation and manufacturing rules before fabrication.

## Bring-up sequence

1. Visual inspection and continuity checks with power disconnected.
2. Verify supply polarity and resistance to ground.
3. Apply current-limited power and measure rails.
4. Check reset/boot behavior and clock/console output.
5. Verify one interface/peripheral at a time.
6. Run thermal and current checks under representative load.
7. Record measurements, firmware revision, board revision and deviations.

## References

- https://docs.espressif.com/projects/esp-idf/en/latest/
- https://www.st.com/en/microcontrollers-microprocessors/stm32-32-bit-arm-cortex-mcus.html
- https://www.raspberrypi.com/documentation/microcontrollers/
- https://docs.kicad.org/
