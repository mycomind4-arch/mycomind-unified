import { calculate, solve } from './ohms-law/calc.js';
import { assertClose } from './shared/test-runner.js';

const tests = [
  {
    name: '240 V at 10 A produces 24 Ω and 2,400 W',
    source: 'Independent dimensional check of Ohm and Joule laws',
    run() {
      const { outputs } = calculate({ pair: 'vi', voltage_v: 240, current_a: 10 });
      assertClose(outputs.resistance_out_ohm, 24, { rel: 1e-12 }, 'resistance');
      assertClose(outputs.power_out_w, 2400, { rel: 1e-12 }, 'power');
    },
  },
  {
    name: '400 W into 16 Ω produces 80 V and 5 A',
    source: 'Independent rearrangement of P = I²R and V = IR',
    run() {
      const result = solve('pr', { p: 400, r: 16 });
      assertClose(result.v, 80, { rel: 1e-12 }, 'voltage');
      assertClose(result.i, 5, { rel: 1e-12 }, 'current');
    },
  },
];
export { tests };
