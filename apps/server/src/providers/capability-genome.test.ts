import { describe, expect, it } from 'vitest';
import {
  assessGenomeCompatibility,
  validateGenomeCapability,
  type GenomeCapabilityRecord
} from './capability-genome';

const record = (overrides: Partial<GenomeCapabilityRecord> = {}): GenomeCapabilityRecord => ({
  schemaVersion: 1,
  id: 'engine:packages/example',
  kind: 'engine',
  name: 'Example Engine',
  version: '1.2.0',
  description: 'A bounded example capability.',
  source: {
    kind: 'workspace', locator: 'packages/example',
    revision: 'abc123',
    license: { declared: 'MIT', review: 'approved', evidenceRef: 'docs/licenses/example' }
  },
  contracts: {
    inputs: 'documented', outputs: 'documented',
    inputSchemaRef: 'schemas/example-input.json',
    outputSchemaRef: 'schemas/example-output.json'
  },
  dependencies: [{ id: 'library:packages/shared', versionRange: '^2.0.0', optional: false }],
  compatibility: {
    operatingSystems: ['darwin'],
    architectures: ['x64'],
    runtimes: ['node >=20']
  },
  permissions: { risk: 'low', scopes: ['workspace:read'], ownerApprovalRequired: false },
  verification: {
    status: 'independently-verified',
    criteria: ['unit tests', 'contract tests'],
    evidenceRefs: ['runs/verify-123'],
    lastVerifiedAt: '2026-12-26T12:00:00.000Z'
  },
  performance: { costClass: 'local', resourceClass: 'light', latencyMs: 12 },
  lifecycle: 'owner-approved',
  ...overrides
});

const environment = {
  operatingSystem: 'darwin',
  architecture: 'x64',
  runtimes: ['node >=20']
};

describe('Capability Genome descriptor contract', () => {
  it('accepts a complete canonical descriptor without changing its evidence', () => {
    const candidate = record();
    const result = validateGenomeCapability(candidate);
    expect(result).toEqual({ valid: true, value: candidate });
  });

  it('rejects malformed identity, unsupported schema versions and invalid timestamps', () => {
    const candidate = {
      ...record(),
      schemaVersion: 99,
      id: '../escape',
      verification: { ...record().verification, lastVerifiedAt: 'yesterday' }
    };
    const result = validateGenomeCapability(candidate);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors).toContain('schemaVersion must be 1');
      expect(result.errors).toContain('id must be a stable kind-prefixed identifier');
      expect(result.errors).toContain('verification.lastVerifiedAt must be an ISO timestamp');
    }
  });

  it('rejects duplicate dependencies rather than silently deduplicating them', () => {
    const candidate = record({
      dependencies: [
        { id: 'library:packages/shared', optional: false },
        { id: 'library:packages/shared', optional: true }
      ]
    });
    const result = validateGenomeCapability(candidate);
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.errors).toContain('dependencies contains duplicate id library:packages/shared');
  });

  it('rejects executable or unbounded metadata fields by shape and size', () => {
    const candidate = {
      ...record(),
      source: { ...record().source, locator: 'x'.repeat(1001) },
      performance: { costClass: 'local', resourceClass: 'light', latencyMs: -1 }
    };
    const result = validateGenomeCapability(candidate);
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors).toContain('source.locator is required');
      expect(result.errors).toContain('performance.latencyMs must be a non-negative finite number');
    }
  });
});

describe('Capability Genome compatibility assessment', () => {
  it('passes only when platform, dependencies, license, verification and approval are all satisfied', () => {
    const result = assessGenomeCompatibility(record(), environment, [{
      id: 'library:packages/shared', status: 'available', versionCompatible: true
    }]);
    expect(result).toEqual({ compatible: true, blockers: [], warnings: [] });
  });

  it('blocks incompatible platforms and missing required dependencies', () => {
    const result = assessGenomeCompatibility(record({
      compatibility: { operatingSystems: ['linux'], architectures: ['arm64'], runtimes: ['python >=3.11'] }
    }), environment, []);
    expect(result.compatible).toBe(false);
    expect(result.blockers).toEqual(expect.arrayContaining([
      'unsupported operating system: darwin',
      'unsupported architecture: x64',
      'required runtime not observed: python >=3.11',
      'dependency missing: library:packages/shared'
    ]));
  });

  it('does not treat an unknown dependency version as compatible', () => {
    const result = assessGenomeCompatibility(record(), environment, [{
      id: 'library:packages/shared', status: 'available'
    }]);
    expect(result.compatible).toBe(false);
    expect(result.blockers).toContain('dependency version not verified: library:packages/shared (^2.0.0)');
  });

  it('keeps optional dependency failures visible as warnings, not blockers', () => {
    const result = assessGenomeCompatibility(record({
      dependencies: [{ id: 'library:packages/optional', versionRange: '^1', optional: true }]
    }), environment, []);
    expect(result.compatible).toBe(true);
    expect(result.warnings).toContain('dependency missing: library:packages/optional');
  });

  it('blocks unreviewed licenses, unknown risk, weak verification and unapproved lifecycle states', () => {
    const candidate = record({
      source: { kind: 'external', locator: 'https://example.invalid/repo', license: { review: 'unknown' } },
      permissions: { risk: 'unknown', scopes: [], ownerApprovalRequired: true },
      verification: { status: 'schema-only', criteria: [], evidenceRefs: [] },
      lifecycle: 'staged'
    });
    const result = assessGenomeCompatibility(candidate, environment, [{
      id: 'library:packages/shared', status: 'available', versionCompatible: true
    }]);
    expect(result.compatible).toBe(false);
    expect(result.blockers).toEqual(expect.arrayContaining([
      'license review is unknown',
      'permission risk is unknown',
      'verification is schema-only, not independently-verified',
      'lifecycle is staged, not owner-approved'
    ]));
  });

  it('does not inspect the host or infer that a capability is active', () => {
    const candidate = record({ lifecycle: 'independently-verified' });
    const result = assessGenomeCompatibility(candidate, environment, [{
      id: 'library:packages/shared', status: 'available', versionCompatible: true
    }]);
    expect(result.compatible).toBe(false);
    expect(result.blockers).toContain('lifecycle is independently-verified, not owner-approved');
  });
});
