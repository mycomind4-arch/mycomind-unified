import { describe, expect, it } from 'vitest';
import { classifyConnectedToolRisk, requestConnectedToolApproval } from './tool-risk';

describe('connected tool risk classification', () => {
  it('keeps read-only lookups low risk', () => {
    expect(classifyConnectedToolRisk('list_records', 'List records from the workspace.')).toBe('low');
    expect(classifyConnectedToolRisk('search_messages', 'Search message history.')).toBe('low');
    expect(classifyConnectedToolRisk('unknown_operation', 'A tool with an ambiguous description.')).toBe('medium');
  });
  it('queues writes and changes for approval', () => {
    expect(classifyConnectedToolRisk('create_record', 'Create a record.')).toBe('medium');
    expect(classifyConnectedToolRisk('update_settings', 'Update service settings.')).toBe('medium');
  });
  it('requires higher-risk approval for irreversible or external actions', () => {
    expect(classifyConnectedToolRisk('delete_account', 'Delete the account.')).toBe('high');
    expect(classifyConnectedToolRisk('send_email', 'Send an email to a customer.')).toBe('high');
    expect(classifyConnectedToolRisk('perform_action', 'This action will publish a public release.')).toBe('high');
  });
  it('refuses to persist credential-like arguments in approval records', () => {
    expect(() => requestConnectedToolApproval({
      pluginId: 'mail-service', pluginName: 'Mail service', toolName: 'send_email',
      description: 'Send an email.', args: { to: 'person@example.com', access_token: 'do-not-store' }
    })).toThrow(/Sensitive field/);
  });
});
