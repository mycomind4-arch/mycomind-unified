/**
 * Canonical Capability Genome contracts.
 *
 * This module is intentionally metadata-only: parsing and compatibility assessment
 * never import packages, install dependencies, invoke MCP tools or activate a capability.
 */
export const GENOME_SCHEMA_VERSION = 1 as const;

export type GenomeCapabilityKind =
  | 'engine' | 'library' | 'mcp-tool' | 'skill' | 'agent-role'
  | 'prompt-pack' | 'verified-learning' | 'adapter';

export type GenomeLifecycleState =
  | 'discovered' | 'inspected' | 'staged' | 'dependency-validated'
  | 'schema-validated' | 'test-passed' | 'runtime-observed'
  | 'independently-verified' | 'owner-approved' | 'active'
  | 'disabled' | 'deprecated' | 'rejected';

export type GenomeCapabilityRecord = {
  schemaVersion: typeof GENOME_SCHEMA_VERSION;
  id: string;
  kind: GenomeCapabilityKind;
  name: string;
  version: string | null;
  description: string;
  source: {
    kind: 'workspace' | 'library' | 'mcp' | 'repository' | 'external' | 'builtin';
    locator: string;
    revision?: string;
    license: {
      declared?: string;
      review: 'approved' | 'review-required' | 'unknown' | 'restricted';
      evidenceRef?: string;
    };
  };
  contracts: {
    inputs: 'documented' | 'not-documented';
    outputs: 'documented' | 'not-documented';
    inputSchemaRef?: string;
    outputSchemaRef?: string;
  };
  dependencies: Array<{
    id: string;
    versionRange?: string;
    optional: boolean;
  }>;
  compatibility: {
    operatingSystems: string[];
    architectures: string[];
    runtimes: string[];
  };
  permissions: {
    risk: 'low' | 'medium' | 'high' | 'unknown';
    scopes: string[];
    ownerApprovalRequired: boolean;
  };
  verification: {
    status: 'not-run' | 'schema-only' | 'tests-passed' | 'runtime-observed' | 'independently-verified';
    criteria: string[];
    evidenceRefs: string[];
    lastVerifiedAt?: string;
  };
  performance: {
    costClass: 'local' | 'external' | 'unknown';
    resourceClass: 'light' | 'moderate' | 'heavy' | 'unknown';
    latencyMs?: number;
  };
  lifecycle: GenomeLifecycleState;
};

const KINDS = new Set<GenomeCapabilityKind>([
  'engine', 'library', 'mcp-tool', 'skill', 'agent-role',
  'prompt-pack', 'verified-learning', 'adapter'
]);
const LIFECYCLE = new Set<GenomeLifecycleState>([
  'discovered', 'inspected', 'staged', 'dependency-validated', 'schema-validated',
  'test-passed', 'runtime-observed', 'independently-verified', 'owner-approved',
  'active', 'disabled', 'deprecated', 'rejected'
]);
const VERIFICATION = new Set<GenomeCapabilityRecord['verification']['status']>([
  'not-run', 'schema-only', 'tests-passed', 'runtime-observed', 'independently-verified'
]);
const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const isString = (value: unknown, max = 512): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const isStringArray = (value: unknown, maxItems = 100): value is string[] =>
  Array.isArray(value) && value.length <= maxItems && value.every(item => isString(item, 512));
const isIsoDate = (value: unknown) =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value));

/** Validate untrusted input without executing, coercing or silently repairing it. */
export function validateGenomeCapability(input: unknown):
  | { valid: true; value: GenomeCapabilityRecord }
  | { valid: false; errors: string[] } {
  const errors: string[] = [];
  if (!isObject(input)) return { valid: false, errors: ['record must be an object'] };
  const add = (condition: boolean, message: string) => { if (!condition) errors.push(message); };
  add(input.schemaVersion === GENOME_SCHEMA_VERSION, 'schemaVersion must be 1');
  add(isString(input.id, 240) && /^[a-z][a-z0-9-]*:[A-Za-z0-9@._/-]{1,220}$/.test(input.id), 'id must be a stable kind-prefixed identifier');
  add(typeof input.kind === 'string' && KINDS.has(input.kind as GenomeCapabilityKind), 'kind is unsupported');
  add(isString(input.name, 180), 'name is required and must be at most 180 characters');
  add(input.version === null || isString(input.version, 100), 'version must be null or a non-empty string');
  add(typeof input.description === 'string' && input.description.length <= 2000, 'description must be a string of at most 2000 characters');

  const source = input.source;
  if (!isObject(source)) errors.push('source must be an object');
  else {
    add(['workspace', 'library', 'mcp', 'repository', 'external', 'builtin'].includes(String(source.kind)), 'source.kind is unsupported');
    add(isString(source.locator, 1000), 'source.locator is required');
    add(source.revision === undefined || isString(source.revision, 240), 'source.revision must be a bounded string');
    if (!isObject(source.license)) errors.push('source.license must be an object');
    else {
      add(source.license.declared === undefined || isString(source.license.declared, 120), 'license.declared must be a bounded string');
      add(['approved', 'review-required', 'unknown', 'restricted'].includes(String(source.license.review)), 'license.review is invalid');
      add(source.license.evidenceRef === undefined || isString(source.license.evidenceRef, 1000), 'license.evidenceRef must be a bounded string');
    }
  }

  const contracts = input.contracts;
  if (!isObject(contracts)) errors.push('contracts must be an object');
  else {
    add(['documented', 'not-documented'].includes(String(contracts.inputs)), 'contracts.inputs is invalid');
    add(['documented', 'not-documented'].includes(String(contracts.outputs)), 'contracts.outputs is invalid');
    add(contracts.inputSchemaRef === undefined || isString(contracts.inputSchemaRef, 1000), 'inputSchemaRef must be a bounded string');
    add(contracts.outputSchemaRef === undefined || isString(contracts.outputSchemaRef, 1000), 'outputSchemaRef must be a bounded string');
  }

  add(Array.isArray(input.dependencies) && input.dependencies.length <= 200, 'dependencies must be an array of at most 200 entries');
  if (Array.isArray(input.dependencies)) {
    const ids = new Set<string>();
    input.dependencies.forEach((dependency, index) => {
      if (!isObject(dependency)) { errors.push(`dependencies[${index}] must be an object`); return; }
      add(isString(dependency.id, 240) && /^[a-z][a-z0-9-]*:[A-Za-z0-9@._/-]{1,220}$/.test(dependency.id), `dependencies[${index}].id is invalid`);
      if (typeof dependency.id === 'string') {
        add(!ids.has(dependency.id), `dependencies contains duplicate id ${dependency.id}`);
        ids.add(dependency.id);
      }
      add(dependency.versionRange === undefined || isString(dependency.versionRange, 120), `dependencies[${index}].versionRange is invalid`);
      add(typeof dependency.optional === 'boolean', `dependencies[${index}].optional must be boolean`);
    });
  }

  const compatibility = input.compatibility;
  if (!isObject(compatibility)) errors.push('compatibility must be an object');
  else {
    add(isStringArray(compatibility.operatingSystems), 'compatibility.operatingSystems is invalid');
    add(isStringArray(compatibility.architectures), 'compatibility.architectures is invalid');
    add(isStringArray(compatibility.runtimes), 'compatibility.runtimes is invalid');
  }

  const permissions = input.permissions;
  if (!isObject(permissions)) errors.push('permissions must be an object');
  else {
    add(['low', 'medium', 'high', 'unknown'].includes(String(permissions.risk)), 'permissions.risk is invalid');
    add(isStringArray(permissions.scopes, 50), 'permissions.scopes is invalid');
    add(typeof permissions.ownerApprovalRequired === 'boolean', 'permissions.ownerApprovalRequired must be boolean');
  }

  const verification = input.verification;
  if (!isObject(verification)) errors.push('verification must be an object');
  else {
    add(typeof verification.status === 'string' && VERIFICATION.has(verification.status as GenomeCapabilityRecord['verification']['status']), 'verification.status is invalid');
    add(isStringArray(verification.criteria, 50), 'verification.criteria is invalid');
    add(isStringArray(verification.evidenceRefs, 100), 'verification.evidenceRefs is invalid');
    add(verification.lastVerifiedAt === undefined || isIsoDate(verification.lastVerifiedAt), 'verification.lastVerifiedAt must be an ISO timestamp');
  }

  const performance = input.performance;
  if (!isObject(performance)) errors.push('performance must be an object');
  else {
    add(['local', 'external', 'unknown'].includes(String(performance.costClass)), 'performance.costClass is invalid');
    add(['light', 'moderate', 'heavy', 'unknown'].includes(String(performance.resourceClass)), 'performance.resourceClass is invalid');
    add(performance.latencyMs === undefined || (typeof performance.latencyMs === 'number' && Number.isFinite(performance.latencyMs) && performance.latencyMs >= 0), 'performance.latencyMs must be a non-negative finite number');
  }

  add(typeof input.lifecycle === 'string' && LIFECYCLE.has(input.lifecycle as GenomeLifecycleState), 'lifecycle is invalid');

  if (errors.length) return { valid: false, errors };
  // The guards above establish the complete shape; retain the supplied values unchanged.
  return { valid: true, value: input as unknown as GenomeCapabilityRecord };
}

export type GenomeEnvironment = {
  operatingSystem: string;
  architecture: string;
  runtimes: string[];
};
export type GenomeDependencyObservation = {
  id: string;
  status: 'available' | 'blocked' | 'missing';
  versionCompatible?: boolean;
};

export type GenomeCompatibilityAssessment = {
  compatible: boolean;
  blockers: string[];
  warnings: string[];
};

/**
 * Assess only declared metadata and supplied observations. This does not resolve
 * semver ranges itself, inspect the host, install dependencies or execute code.
 */
export function assessGenomeCompatibility(
  capability: GenomeCapabilityRecord,
  environment: GenomeEnvironment,
  dependencyObservations: readonly GenomeDependencyObservation[]
): GenomeCompatibilityAssessment {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const matches = (allowed: string[], actual: string) =>
    !allowed.length || allowed.some(value => value.toLowerCase() === actual.toLowerCase());

  if (!matches(capability.compatibility.operatingSystems, environment.operatingSystem))
    blockers.push(`unsupported operating system: ${environment.operatingSystem}`);
  if (!matches(capability.compatibility.architectures, environment.architecture))
    blockers.push(`unsupported architecture: ${environment.architecture}`);
  for (const runtime of capability.compatibility.runtimes) {
    if (!environment.runtimes.some(value => value.toLowerCase() === runtime.toLowerCase()))
      blockers.push(`required runtime not observed: ${runtime}`);
  }

  const observations = new Map(dependencyObservations.map(item => [item.id, item]));
  for (const dependency of capability.dependencies) {
    const observation = observations.get(dependency.id);
    if (!observation || observation.status === 'missing') {
      (dependency.optional ? warnings : blockers).push(`dependency missing: ${dependency.id}`);
      continue;
    }
    if (observation.status === 'blocked') {
      (dependency.optional ? warnings : blockers).push(`dependency blocked: ${dependency.id}`);
      continue;
    }
    if (dependency.versionRange && observation.versionCompatible !== true) {
      const message = observation.versionCompatible === false
        ? `dependency version incompatible: ${dependency.id} (${dependency.versionRange})`
        : `dependency version not verified: ${dependency.id} (${dependency.versionRange})`;
      (dependency.optional ? warnings : blockers).push(message);
    }
  }

  if (capability.source.license.review !== 'approved')
    blockers.push(`license review is ${capability.source.license.review}`);
  if (capability.permissions.risk === 'unknown')
    blockers.push('permission risk is unknown');
  if (capability.verification.status !== 'independently-verified')
    blockers.push(`verification is ${capability.verification.status}, not independently-verified`);
  if (capability.lifecycle !== 'owner-approved' && capability.lifecycle !== 'active')
    blockers.push(`lifecycle is ${capability.lifecycle}, not owner-approved`);

  return { compatible: blockers.length === 0, blockers, warnings };
}
