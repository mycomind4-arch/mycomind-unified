import { randomUUID } from 'node:crypto';
import { sqlite } from './db';
import { getWorkspaceById, validateWorkspaceContext, type WorkspaceContextEnvelope } from '../../../packages/shared/src/workspace-contract';

sqlite.exec(`CREATE TABLE IF NOT EXISTS workspace_handoffs (
 id TEXT PRIMARY KEY, mission_id TEXT NOT NULL, project_id TEXT NOT NULL,
 conversation_id TEXT, source_workspace TEXT NOT NULL, target_workspace TEXT NOT NULL,
 context_json TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_workspace_handoffs_scope ON workspace_handoffs(project_id, conversation_id, created_at);`);

export type WorkspaceHandoff = { id: string; sourceWorkspace: string; targetWorkspace: string; context: WorkspaceContextEnvelope; createdAt: string };
type Row = { id: string; source_workspace: string; target_workspace: string; context_json: string; created_at: string };
function decode(row: Row): WorkspaceHandoff {
  return { id: row.id, sourceWorkspace: row.source_workspace, targetWorkspace: row.target_workspace, context: JSON.parse(row.context_json), createdAt: row.created_at };
}
export function saveWorkspaceHandoff(sourceWorkspace: string, targetWorkspace: string, input: unknown): WorkspaceHandoff {
  const parsed = validateWorkspaceContext(input);
  if (!parsed.valid) throw new Error(parsed.errors.join('; '));
  const context = parsed.value;
  if (!getWorkspaceById(sourceWorkspace) || !getWorkspaceById(targetWorkspace)) throw new Error('Unknown workspace');
  if (sourceWorkspace === targetWorkspace || context.workspaceId !== targetWorkspace) throw new Error('Invalid workspace transfer');
  if (!context.projectId?.trim()) throw new Error('Project scope is required');
  const id = randomUUID(), createdAt = new Date().toISOString();
  sqlite.prepare('INSERT INTO workspace_handoffs VALUES (?,?,?,?,?,?,?,?)').run(id, context.missionId, context.projectId, context.conversationId, sourceWorkspace, targetWorkspace, JSON.stringify(context), createdAt);
  return { id, sourceWorkspace, targetWorkspace, context, createdAt };
}
export function listWorkspaceHandoffs(projectId: string, conversationId?: string | null): WorkspaceHandoff[] {
  if (!projectId.trim()) return [];
  const rows = sqlite.prepare('SELECT * FROM workspace_handoffs WHERE project_id = ? AND conversation_id IS ? ORDER BY created_at DESC, rowid DESC LIMIT 20').all(projectId, conversationId ?? null) as Row[];
  return rows.map(decode);
}
export function buildWorkspaceHandoffContext(projectId: string, conversationId?: string | null): string {
  const handoffs = listWorkspaceHandoffs(projectId, conversationId);
  return handoffs.length ? JSON.stringify(handoffs.map(h => ({ id: h.id, from: h.sourceWorkspace, to: h.targetWorkspace, context: h.context }))) : '';
}
