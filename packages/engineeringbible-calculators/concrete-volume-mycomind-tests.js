import { calculate, barMassPerM } from './concrete-volume/calc.js';
import { assertClose } from './shared/test-runner.js';

export const tests = [
  {
    name: 'A 4 × 3 × 0.15 m plain slab is 1.8 m³ and weighs 4.32 t at 2,400 kg/m³',
    source: 'Independent geometry and density check',
    run() {
      const { outputs } = calculate({
        element: 'slab',
        length_m: 4,
        width_m: 3,
        thickness_m: 0.15,
        waste_pct: 0,
        mix: 'readymix',
        rebar_layout: 'none',
      });
      assertClose(outputs.volume_net_m3, 1.8, { rel: 1e-12 }, 'net volume');
      assertClose(outputs.volume_order_m3, 1.8, { rel: 1e-12 }, 'order volume');
      assertClose(outputs.mass_t, 4.32, { rel: 1e-12 }, 'concrete mass');
    },
  },
  {
    name: 'A 10 mm reinforcing bar has a mass of 0.6165 kg/m using steel density 7,850 kg/m³',
    source: 'Independent circular-section mass calculation',
    run() {
      assertClose(barMassPerM(0.01), (7850 * Math.PI * 0.01 ** 2) / 4, { rel: 1e-12 }, '10 mm bar mass');
    },
  },
];
