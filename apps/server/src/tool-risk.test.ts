import { describe, expect, it } from 'vitest';
import { getToolApproval } from './approval-store';
import { classifyConnectedToolRisk, requestConnectedToolApproval } from './tool-risk';

describe('connected tool risk classification and approval gate', () => {
  it('allows read-only lookups to execute without an approval record', () => {
    expect(classifyConnectedToolRisk('list_records', 'List records from the workspace.')).toBe('low');
    expect(classifyConnectedToolRisk('search_messages', 'Search message history.')).toBe('low');
    expect(requestConnectedToolApproval({
      pluginId: 'test', pluginName: 'Test', toolName: 'list_records',
      description: 'List records.', args: {}, inputSchema: { type: 'object' }
    })).toBeNull();
  });

  it('holds medium-risk writes for exact owner approval', () => {
    expect(classifyConnectedToolRisk('create_record', 'Create a record.')).toBe('medium');
    const approval = requestConnectedToolApproval({
      pluginId: 'test-medium', pluginName: 'Test', toolName: 'create_record',
      description: 'Create a record.', args: { title: 'hello' },
      reason: 'Create the requested test record.', projectId: 'project-1',
      inputSchema: { type: 'object', properties: { title: { type: 'string' } } }
    });
    expect(approval).toMatchObject({ approvalRequired: true, risk: 'medium', status: 'pending', tool: 'create_record' });
    if (!approval) throw new Error('Expected an approval request.');
    expect(getToolApproval(approval.approvalId)).toMatchObject({
      plugin_id: 'test-medium', plugin_tool_name: 'create_record',
      project_id: 'project-1', status: 'pending', risk: 'medium'
    });
  });

  it('holds high-risk external and irreversible actions for exact owner approval', () => {
    expect(classifyConnectedToolRisk('delete_account', 'Delete the account.')).toBe('high');
    expect(classifyConnectedToolRisk('send_email', 'Send an email to a customer.')).toBe('high');
    expect(classifyConnectedToolRisk('perform_action', 'This action will publish a public release.')).toBe('high');
    const approval = requestConnectedToolApproval({
      pluginId: 'mail-service', pluginName: 'Mail service', toolName: 'send_email',
      description: 'Send an email to a customer.', args: { to: 'person@example.com' },
      reason: 'The owner requested this exact email.'
    });
    expect(approval).toMatchObject({ approvalRequired: true, risk: 'high', status: 'pending', tool: 'send_email' });
  });

  it('refuses to persist credential-like arguments in approval records', () => {
    expect(() => requestConnectedToolApproval({
      pluginId: 'mail-service', pluginName: 'Mail service', toolName: 'send_email',
      description: 'Send an email.', args: { to: 'person@example.com', nested: { access_token: 'do-not-store' } }
    })).toThrow(/Sensitive field/);
  });
});
