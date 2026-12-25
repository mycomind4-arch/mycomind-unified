import { describe, expect, it } from 'vitest';
import { isAgentToolAllowed } from './agent-tool-policy';

describe('per-agent tool policy', () => {
  it('inherits the shared gateway by default while honoring explicit denials', () => {
    expect(isAgentToolAllowed({ mode: 'inherit', allowedTools: [], deniedTools: [] }, 'mycomind_memory_search')).toBe(true);
    expect(isAgentToolAllowed({ mode: 'inherit', allowedTools: [], deniedTools: ['mycomind_memory_save'] }, 'mycomind_memory_save')).toBe(false);
  });
  it('enforces exact allowlists in restricted mode', () => {
    const policy = { mode: 'restricted' as const, allowedTools: ['mycomind_memory_search', 'mycomind_github_read'], deniedTools: ['mycomind_github_read'] };
    expect(isAgentToolAllowed(policy, 'mycomind_memory_search')).toBe(true);
    expect(isAgentToolAllowed(policy, 'mycomind_github_read')).toBe(false);
    expect(isAgentToolAllowed(policy, 'mycomind_github_write')).toBe(false);
  });
});
