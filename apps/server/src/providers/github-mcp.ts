import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const server = new McpServer({ name: 'mycomind-github', version: '1.0.0' });
async function gh(args: string[]) {
  const { stdout } = await exec('gh', args, { timeout: 30000, maxBuffer: 2 * 1024 * 1024, env: process.env });
  return stdout.trim();
}
function textResult(value: unknown) { return { content: [{ type: 'text' as const, text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] }; }
const repoName = z.string().regex(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/, 'Use owner/repository format.');

server.registerTool('list_my_repositories', { description: 'List repositories accessible to the authenticated GitHub account. Use when the user asks to open GitHub or show their repositories.', inputSchema: { limit: z.number().int().min(1).max(100).default(30) }, annotations: { readOnlyHint: true, openWorldHint: true } }, async ({ limit }) => {
  const output = await gh(['repo', 'list', '--json', 'nameWithOwner,description,isPrivate,url,updatedAt', '--limit', String(limit)]);
  return textResult(JSON.parse(output || '[]'));
});
server.registerTool('search_repositories', { description: 'Search GitHub repositories visible to the authenticated account.', inputSchema: { query: z.string().min(1).max(300), limit: z.number().int().min(1).max(50).default(20) }, annotations: { readOnlyHint: true, openWorldHint: true } }, async ({ query, limit }) => {
  const output = await gh(['search', 'repos', query, '--json', 'nameWithOwner,description,isPrivate,url,updatedAt', '--limit', String(limit)]);
  return textResult(JSON.parse(output || '[]'));
});
server.registerTool('view_repository', { description: 'Get repository details, default branch, visibility and URL.', inputSchema: { repository: repoName }, annotations: { readOnlyHint: true, openWorldHint: true } }, async ({ repository }) => textResult(JSON.parse(await gh(['repo', 'view', repository, '--json', 'nameWithOwner,description,isPrivate,url,defaultBranchRef,createdAt,updatedAt,homepageUrl']))));
server.registerTool('search_code', { description: 'Search source code in GitHub repositories accessible to the account.', inputSchema: { query: z.string().min(1).max(300), limit: z.number().int().min(1).max(50).default(20) }, annotations: { readOnlyHint: true, openWorldHint: true } }, async ({ query, limit }) => {
  const output = await gh(['search', 'code', query, '--json', 'repository,path,url,textMatches', '--limit', String(limit)]);
  return textResult(JSON.parse(output || '[]'));
});
server.registerTool('list_repository_issues', { description: 'List open issues in a repository.', inputSchema: { repository: repoName, limit: z.number().int().min(1).max(50).default(20) }, annotations: { readOnlyHint: true, openWorldHint: true } }, async ({ repository, limit }) => {
  const output = await gh(['issue', 'list', '--repo', repository, '--json', 'number,title,state,url,labels,assignees,updatedAt', '--limit', String(limit)]);
  return textResult(JSON.parse(output || '[]'));
});
server.registerTool('list_repository_pull_requests', { description: 'List open pull requests in a repository.', inputSchema: { repository: repoName, limit: z.number().int().min(1).max(50).default(20) }, annotations: { readOnlyHint: true, openWorldHint: true } }, async ({ repository, limit }) => {
  const output = await gh(['pr', 'list', '--repo', repository, '--json', 'number,title,state,url,headRefName,baseRefName,updatedAt', '--limit', String(limit)]);
  return textResult(JSON.parse(output || '[]'));
});

await server.connect(new StdioServerTransport());
