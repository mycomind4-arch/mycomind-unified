import { tests as ohmsUpstream } from './ohms-law/tests.js';
import { tests as ohmsIndependent } from './mycomind-tests.js';
import { tests as concreteUpstream } from './concrete-volume/tests.js';
import { tests as concreteIndependent } from './concrete-volume-mycomind-tests.js';
import { runTests, formatReport } from './shared/test-runner.js';

const suites = [
  ["Ohm's law — upstream", ohmsUpstream],
  ["Ohm's law — MycoMind independent", ohmsIndependent],
  ["Concrete volume — upstream", concreteUpstream],
  ["Concrete volume — MycoMind independent", concreteIndependent],
];
let failed = 0;
for (const [name, tests] of suites) {
  const result = runTests(tests);
  console.log(formatReport(result, name));
  failed += result.failed;
}
if (failed > 0) process.exitCode = 1;
