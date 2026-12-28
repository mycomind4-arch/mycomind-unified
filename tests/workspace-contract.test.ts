import { describe, expect, it } from 'vitest';
import {
  WORKSPACE_CONTRACT_VERSION,
  WORKSPACE_REGISTRY,
  getWorkspaceForSection,
  getWorkspaceLauncherEntries,
  resolveWorkspaceIntent,
  validateWorkspaceContext,
} from '../packages/shared/src/workspace-contract';

describe('central workspace registry', () => {
  it('has unique stable identifiers and valid launch targets', () => {
    const ids = WORKSPACE_REGISTRY.map((workspace) => workspace.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const workspace of WORKSPACE_REGISTRY) {
      expect(workspace.name.trim()).not.toBe('');
      expect(workspace.purpose.trim()).not.toBe('');
      expect(workspace.capabilities.length).toBeGreaterThan(0);
      expect(workspace.requiredInputs.length).toBeGreaterThan(0);
      expect(workspace.outputs.length).toBeGreaterThan(0);
      expect(workspace.permissions.length).toBeGreaterThan(0);
      expect(workspace.agentActions.length).toBeGreaterThan(0);
      expect(workspace.verification.length).toBeGreaterThan(0);
    }
  });

  it('resolves every section launcher back to the same registry entry', () => {
    for (const workspace of WORKSPACE_REGISTRY) {
      if (workspace.launch.kind === 'section') {
        expect(getWorkspaceForSection(workspace.launch.section)?.id).toBe(workspace.id);
      }
    }
  });

  it('exposes only explicitly user-launchable workspaces', () => {
    expect(getWorkspaceLauncherEntries().every((workspace) => workspace.activation.userLaunchable)).toBe(true);
    expect(getWorkspaceLauncherEntries()).toHaveLength(10);
  });

  it('finds the most relevant workspace for common user intents', () => {
    expect(resolveWorkspaceIntent('Please edit my book manuscript').at(0)?.workspace.id).toBe('book-studio');
    expect(resolveWorkspaceIntent('Research competitors and SEO keywords').at(0)?.workspace.id).toBe('marketing');
    expect(resolveWorkspaceIntent('Find a video and inspect its thumbnail').at(0)?.workspace.id).toBe('media-studio');
    expect(resolveWorkspaceIntent('Open a website in the browser').at(0)?.workspace.id).toBe('browser');
    expect(resolveWorkspaceIntent('Create a rainforest ambience soundscape').at(0)?.workspace.id).toBe('soundscape');
    expect(resolveWorkspaceIntent('Build a website for my business').at(0)?.workspace.id).toBe('development');
    expect(resolveWorkspaceIntent('Build an app for my business').at(0)?.workspace.id).toBe('development');
    expect(resolveWorkspaceIntent('Finish this book manuscript').at(0)?.workspace.id).toBe('book-studio');
    expect(resolveWorkspaceIntent('Review security vulnerabilities').at(0)?.workspace.id).toBe('security-workbench');
  });

  it('returns no match for generic chat', () => {
    expect(resolveWorkspaceIntent('Hello, how are you?')).toEqual([]);
  });
});

describe('workspace context contract', () => {
  const validContext = {
    contractVersion: WORKSPACE_CONTRACT_VERSION,
    workspaceId: 'book-studio',
    missionId: 'mission-123',
    projectId: 'project-123',
    conversationId: 'conversation-123',
    objective: 'Finish chapter three and validate the manuscript.',
    lifecycle: 'active',
    artifacts: [{ id: 'artifact-1', kind: 'manuscript', name: 'Draft.docx' }],
    decisions: ['Preserve the existing chapter order.'],
    updatedAt: '2026-12-27T17:00:00.000Z',
  };

  it('accepts a complete valid context envelope', () => {
    const result = validateWorkspaceContext(validContext);
    expect(result.valid).toBe(true);
    if (result.valid) expect(result.value.workspaceId).toBe('book-studio');
  });

  it('rejects unknown workspaces and malformed context', () => {
    const result = validateWorkspaceContext({ ...validContext, workspaceId: 'made-up-studio', missionId: '', artifacts: 'none' });
    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.errors).toContain('workspaceId is not registered');
      expect(result.errors).toContain('missionId is required');
      expect(result.errors).toContain('artifacts must contain id, kind and name strings');
    }
  });

  it('rejects unsupported contract versions', () => {
    const result = validateWorkspaceContext({ ...validContext, contractVersion: 99 });
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.errors).toContain('contractVersion is unsupported');
  });
});
