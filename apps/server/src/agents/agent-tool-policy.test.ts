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


describe('MycoCommander tool availability', () => {
  it('keeps native computer capabilities available to specialist agents with restricted optional tool lists', () => {
    const policy = { mode:'restricted' as const, allowedTools:['mycomind_memory_search'], deniedTools:[] };
    for (const tool of ['mycomind_commander_status','mycomind_filesystem_read_file','mycomind_local_process_start','mycomind_terminal_session_start','mycomind_desktop_window_inspect']) {
      expect(isAgentToolAllowed(policy,tool)).toBe(true);
    }
  });
  it('still honors explicit agent-level denials for native computer capabilities', () => {
    const policy = { mode:'restricted' as const, allowedTools:[], deniedTools:['mycomind_desktop_text_enter'] };
    expect(isAgentToolAllowed(policy,'mycomind_desktop_text_enter')).toBe(false);
  });
});
