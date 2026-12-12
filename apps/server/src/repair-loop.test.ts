import { describe, expect, it } from 'vitest';
import { buildRepairPrompt, failureSignature, runBoundedRepairLoop, type RepairVerification } from './repair-loop';

const failed = (summary = 'Expected heading was missing.'): RepairVerification => ({
  status: 'failed',
  checks: [{ name: 'browser smoke', status: 'failed', summary, output: 'AssertionError: heading not found' }]
});
const passed: RepairVerification = { status: 'verified', checks: [{ name: 'build', status: 'passed', summary: 'Build passed.' }] };

describe('bounded repair loop', () => {
  it('passes the actual failed check and evidence to the repair prompt', () => {
    const prompt = buildRepairPrompt(failed(), 1, 3);
    expect(prompt).toContain('browser smoke');
    expect(prompt).toContain('Expected heading was missing.');
    expect(prompt).toContain('AssertionError');
    expect(prompt).toContain('Do not edit, disable, weaken, or bypass');
  });

  it('stops immediately after a repeated failure signature', async () => {
    let verifications = 0; let repairs = 0;
    const result = await runBoundedRepairLoop({
      verify: async () => { verifications++; return failed(); },
      repair: async () => { repairs++; }
    });
    expect(result.stopReason).toBe('repeated_failure');
    expect(result.attempts).toBe(1);
    expect(verifications).toBe(2);
    expect(repairs).toBe(1);
  });

  it('stops after at most three distinct failed repair attempts', async () => {
    let verifications = 0; let repairs = 0;
    const result = await runBoundedRepairLoop({
      verify: async () => { verifications++; return failed('Failure signature ' + verifications); },
      repair: async () => { repairs++; }
    });
    expect(result.stopReason).toBe('attempt_limit');
    expect(result.attempts).toBe(3);
    expect(repairs).toBe(3);
    expect(verifications).toBe(4);
  });

  it('stops early when a repair passes independent verification', async () => {
    let verifications = 0; let repairs = 0;
    const result = await runBoundedRepairLoop({
      verify: async () => ++verifications === 1 ? failed() : passed,
      repair: async (_failure, attempt, prompt) => { repairs++; expect(attempt).toBe(1); expect(prompt).toContain('attempt 1 of 3'); }
    });
    expect(result.stopReason).toBe('verified');
    expect(result.verification.status).toBe('verified');
    expect(result.attempts).toBe(1);
    expect(repairs).toBe(1);
  });

  it('normalizes whitespace in failure signatures', () => {
    expect(failureSignature(failed('Expected   heading was missing.'))).toBe(failureSignature(failed('Expected heading was missing.')));
  });
});
