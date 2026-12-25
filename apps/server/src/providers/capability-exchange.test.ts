import { describe, expect, it } from 'vitest';
import { describeCapabilities, searchCapabilities, resolveCapabilityReferences, declaredPromptPackEngines, describeBuiltinSkills, describePersistentSkills, describeAgentRoles, describeMcpTools, describeVerifiedCapabilityLearnings, engineRegistryKeys } from './capability-exchange';
import { validatePackCatalog, type PromptPackRecord } from '../../../../packages/prompt-pack-engine/src/index';

const pack = (status: PromptPackRecord['status']): PromptPackRecord => ({
  id: 'sample', name: 'Sample', domain: 'business', status, description: 'Example',
  sourceNotes: 'Archive', workflow: [], safety: [], engineIds: ['calc'], toolNames: ['calculate']
});
describe('capability exchange metadata', () => {
  it('federates sources without mutating them or claiming activation', () => {
    const p = pack('recovered');
    const items = describeCapabilities([{ name: 'Calculator', path: 'packages/calc' }], [p]);
    expect(items.map(i => i.kind)).toEqual(['library', 'prompt-pack']);
    expect(items[1].dependencies).toEqual(['calc']);
    items[1].dependencies.push('other');
    expect(p.engineIds).toEqual(['calc']);
    expect(items.every(i => i.activation === 'not_assessed')).toBe(true);
    expect(searchCapabilities(items, 'calculate').count).toBe(1);
  });
  it('blocks incomplete sources and bounds results', () => {
    for (const status of ['pointer_only', 'review_required'] as const)
      expect(describeCapabilities([], [pack(status)])[0].activation).toBe('blocked');
    expect(searchCapabilities(describeCapabilities([], [pack('partial')]), '', 0).items).toHaveLength(1);
  });
  it('allows installed reconstructed skills but blocks reconstructed records held from installation', () => {
    const installed={...pack('reconstructed'),skillInstalled:true,sourceRecoveryStatus:'pointer_only' as const,specFile:'SAMPLE-RECONSTRUCTION.md'};
    const held={...installed,skillInstalled:false};
    expect(describeCapabilities([], [installed])[0].activation).toBe('not_assessed');
    expect(describeCapabilities([], [held])[0].activation).toBe('blocked');
    expect(describeCapabilities([], [installed])[0].status).toBe('reconstructed');
  });
});

describe('capability reference resolution', () => {
  it('distinguishes declared references from runtime verification', () => {
    const item = describeCapabilities([], [pack('recovered')])[0];
    const result = resolveCapabilityReferences(item, { engines: ['calc'], tools: [] });
    expect(result.dependencies).toEqual([{ id: 'calc', declared: true, resolution: 'catalog-resolved' }]);
    expect(result.tools).toEqual([{ id: 'calculate', declared: false, resolution: 'unresolved' }]);
    expect(result.unresolved).toEqual(['tool:calculate']);
    expect(result.runtimeVerified).toBe(false);
  });
  it('does not unblock restricted sources when references exist', () => {
    const item = describeCapabilities([], [pack('pointer_only')])[0];
    expect(resolveCapabilityReferences(item, { engines: ['calc'], tools: ['calculate'] }).activation).toBe('blocked');
  });
});

it('resolves engine aliases only when their backing tool is declared', () => {
  expect(declaredPromptPackEngines(['mycomind_cash_forecast', 'unknown'])).toEqual(['cash-forecast']);
  expect(declaredPromptPackEngines([])).toEqual([]);
});

it('exposes built-in skills as searchable metadata without activating them', () => {
  const skills = describeBuiltinSkills([{ file: 'document-processing.md', keywords: ['pdf', 'extract'] }]);
  expect(searchCapabilities(skills, 'pdf').items[0]).toMatchObject({ kind: 'skill', source: 'backend/app/skills/document-processing.md', activation: 'not_assessed' });
});


it('exposes persistent skills as searchable but unreviewed metadata', () => {
  const skills = describePersistentSkills([{ slug: 'fundflow', name: 'FundFlow Grant Writing OS', description: 'Grant eligibility and funding forecasts', source: 'agent-workspace/skills/fundflow/SKILL.md' }]);
  expect(searchCapabilities(skills, 'grant').items[0]).toMatchObject({
    id: 'skill:persistent:fundflow', kind: 'skill', status: 'installed_unreviewed',
    activation: 'not_assessed', tools: [], dependencies: []
  });
});


it('treats null prompt counts as unknown catalog metadata, not malformed data', () => {
  expect(validatePackCatalog([{ ...pack('recovered'), promptCount: null }])).toEqual([]);
  expect(validatePackCatalog([{ ...pack('recovered'), promptCount: 1.5 }])).toContain('Record 1: promptCount must be a non-negative integer.');
});

it('exposes canonical specialist roles without claiming execution', () => {
  const roles = describeAgentRoles([{ name: 'mycomind_researcher', title: 'Researcher', description: 'Verifies authoritative technical sources.' }]);
  expect(searchCapabilities(roles, 'researcher').items[0]).toMatchObject({
    id: 'agent-role:mycomind_researcher', kind: 'agent-role', status: 'role_definition', activation: 'not_assessed'
  });
});


it('federates live MCP schemas as untrusted metadata without executing tools', () => {
  const tools = describeMcpTools('example-server', 'Example Server', [{ name: 'search_records', description: 'Search records', inputSchema: { type: 'object', properties: { query: { type: 'string' } } } }], 'connected', '2026-12-24T00:00:00.000Z');
  expect(searchCapabilities(tools, 'example search').items[0]).toMatchObject({
    id: 'mcp-tool:example-server:search_records', kind: 'mcp-tool', serverId: 'example-server',
    runtimeStatus: 'connected', schemaTrust: 'external-untrusted', inputSchema: { type: 'object' }
  });
});

it('omits oversized external schemas and rejects malformed tool names', () => {
  const tools = describeMcpTools('example', 'Example', [
    { name: 'ok_tool', inputSchema: { type: 'object', description: 'x'.repeat(25000) } },
    { name: '../escape', inputSchema: { type: 'object' } }
  ], 'connected');
  expect(tools).toHaveLength(1);
  expect(tools[0].inputSchema).toBeUndefined();
});

it('federates only verified learnings with passed verification checks', () => {
  const learnings = describeVerifiedCapabilityLearnings([{
    run_id: 'run-123', task: 'Build a robust search adapter', summary: 'Implemented and verified provider mapping.',
    reusableAssets: ['apps/server/src/search.ts'], verification_json: '[{"name":"tests","status":"passed"}]', created_at: '2026-12-24T00:00:00.000Z'
  }]);
  expect(searchCapabilities(learnings, 'search').items[0]).toMatchObject({
    id: 'learning:run-123', kind: 'verified-learning', status: 'verified',
    verificationChecks: ['tests'], reusableAssets: ['apps/server/src/search.ts']
  });
  expect(describeVerifiedCapabilityLearnings([{ run_id: 'bad', task: 'Unverified', summary: 'No checks', reusableAssets: [], verification_json: '[]', created_at: '' }])).toEqual([]);
});


it('preserves explicitly declared skill dependencies and tools without inferring them', () => {
  const skill = describePersistentSkills([{
    slug: 'explicit-skill', name: 'Explicit Skill', description: 'Test', source: 'skills/explicit/SKILL.md',
    engineIds: ['packages/document-intelligence-engine'], toolNames: ['mycomind_document_extract']
  }])[0];
  expect(skill.dependencies).toEqual(['packages/document-intelligence-engine']);
  expect(skill.tools).toEqual(['mycomind_document_extract']);
  expect(resolveCapabilityReferences(skill, {
    engines: ['packages/document-intelligence-engine'], tools: ['mycomind_document_extract']
  })).toMatchObject({ dependencies: [{ declared: true, resolution: 'catalog-resolved' }], tools: [{ declared: true, resolution: 'schema-observed' }], runtimeVerified: false });
});

it('builds engine registry keys only from engine catalog entries and observed tool aliases', () => {
  expect(engineRegistryKeys([
    { name: '@mycomind/document-intelligence-engine', path: 'packages/document-intelligence-engine', kind: 'engine' },
    { name: 'Not an engine', path: 'docs/not-engine', kind: 'document' }
  ], ['mycomind_cash_forecast'])).toEqual([
    'packages/document-intelligence-engine', '@mycomind/document-intelligence-engine',
    'document-intelligence-engine', 'cash-forecast'
  ]);
});


it('ranks partial natural-language capability queries instead of requiring every word to match', () => {
  const items = [
    ...describePersistentSkills([
      { slug: 'ble-device-engineering', name: 'Bluetooth BLE Device Engineering', description: 'Design GATT services and characteristics', source: 'skills/ble/SKILL.md' },
      { slug: 'esp32-firmware', name: 'ESP32 Firmware Development', description: 'Build and test embedded firmware', source: 'skills/esp32/SKILL.md' }
    ]),
    ...describeMcpTools('native', 'MycoMind', [
      { name: 'mycomind_security_workbench', description: 'Run authorized security diagnostics and inspect network assets.' }
    ], 'local')
  ];
  const result = searchCapabilities(items, 'what tools and skills can help me with BLE GATT?', 10);
  expect(result.count).toBeGreaterThanOrEqual(1);
  expect(result.items[0].id).toBe('skill:persistent:ble-device-engineering');
  expect(result.items.some(item => item.id === 'skill:persistent:esp32-firmware')).toBe(false);
});

it('keeps exact name matches ahead of broad description matches', () => {
  const items = describeMcpTools('native', 'MycoMind', [
    { name: 'mycomind_ble_scan', description: 'Scan Bluetooth Low Energy devices.' },
    { name: 'mycomind_network_diagnostics', description: 'General network diagnostics including Bluetooth interfaces.' }
  ], 'local');
  expect(searchCapabilities(items, 'BLE scan').items[0].name).toBe('mycomind_ble_scan');
});
