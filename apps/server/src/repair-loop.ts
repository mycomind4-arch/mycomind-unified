export type RepairCheck = { name: string; status: 'passed'|'failed'|'skipped'; summary: string; output?: string };
export type RepairVerification = { status: 'verified'|'failed'|'incomplete'; checks: RepairCheck[] };
export type RepairLoopResult = { verification: RepairVerification; attempts: number; stopReason: 'verified'|'repeated_failure'|'attempt_limit' };

export function failureSignature(result: RepairVerification): string {
  return result.checks.filter(check => check.status === 'failed')
    .map(check => check.name.trim().toLowerCase() + ':' + check.summary.trim().toLowerCase().replace(/\s+/g, ' '))
    .sort().join('|');
}

export function buildRepairPrompt(result: RepairVerification, attempt: number, maxAttempts: number): string {
  const failures = result.checks.filter(check => check.status === 'failed').map(check =>
    [
      'CHECK: ' + check.name,
      'FAILURE: ' + check.summary,
      check.output ? 'OUTPUT (tail):\n' + check.output.slice(-3500) : ''
    ].filter(Boolean).join('\n')
  ).join('\n\n');
  return [
    'MycoMind independent verification failed. This is bounded repair attempt ' + attempt + ' of ' + maxAttempts + '.',
    'Fix the underlying project defect shown by the evidence below. Do not edit, disable, weaken, or bypass the verifier or tests. Do not claim success without making a real code change when one is needed.',
    'Keep the scope narrow. Do not add paid services or dependencies unless essential; prefer the existing project stack.',
    '',
    failures,
    '',
    'When finished, briefly state what you changed. MycoMind will rerun the independent verifier.'
  ].join('\n');
}

export async function runBoundedRepairLoop(options: {
  verify: () => Promise<RepairVerification>;
  repair: (failure: RepairVerification, attempt: number, prompt: string) => Promise<void>;
  maxAttempts?: number;
}): Promise<RepairLoopResult> {
  const maxAttempts = Math.max(0, Math.min(3, options.maxAttempts ?? 3));
  let verification = await options.verify();
  if (verification.status === 'verified') return { verification, attempts: 0, stopReason: 'verified' };
  let previousSignature = failureSignature(verification);
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    await options.repair(verification, attempt, buildRepairPrompt(verification, attempt, maxAttempts));
    verification = await options.verify();
    if (verification.status === 'verified') return { verification, attempts: attempt, stopReason: 'verified' };
    const signature = failureSignature(verification);
    if (signature && signature === previousSignature) return { verification, attempts: attempt, stopReason: 'repeated_failure' };
    previousSignature = signature;
  }
  return { verification, attempts: maxAttempts, stopReason: 'attempt_limit' };
}
