import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const repo = process.cwd();
const home = await import('node:fs/promises').then(fs => fs.mkdtemp(join(tmpdir(), 'mycomind-original-tools-')));
const workspace = join(home, 'workspace');
const marker = 'MYCOMIND_TOOL_ACCEPTANCE_MARKER_20261222';
const target = join(workspace, 'tool-test.txt');
const env = {
  ...process.env,
  MYCOMIND_HOME: home,
  MYCOMIND_PROJECT_PATH: workspace,
  MYCOMIND_PROJECTS_ROOT: join(home, 'projects'),
  MYCOMIND_DATA_DIR: join(home, 'data'),
  MYCOMIND_PUBLIC_DIR: join(home, 'public'),
  MYCOMIND_APPROVAL_DB: join(home, 'approvals.sqlite'),
  MYCOMIND_PYTHON: process.env.MYCOMIND_PYTHON || process.env.PYTHON || 'python3',
  MYCOMIND_TOOLS_RUNTIME: join(repo, 'third_party/mycomind-manus-runtime/mycomind_tool_runtime.py'),
};
const client = new Client({ name: 'original-tools-acceptance', version: '1.0.0' });
const transport = new StdioClientTransport({
  command: process.execPath,
  args: ['--import', 'tsx', 'apps/server/src/providers/original-tools-mcp.ts'],
  env,
  stderr: 'inherit',
});
const text = result => {
  assert(!result.isError, result.content?.map(item => item.text || '').join('\n'));
  return result.content?.filter(item => item.type === 'text').map(item => item.text).join('\n') || '';
};
try {
  await mkdir(workspace, { recursive: true });
  await mkdir(env.MYCOMIND_PROJECTS_ROOT, { recursive: true });
  await writeFile(target, marker + '\nsecond line\n');
  await client.connect(transport);

  const catalog = JSON.parse(text(await client.callTool({
    name: 'mycomind_original_tools_catalog',
    arguments: { includeRestricted: true },
  })));
  assert.equal(catalog.total, 149);
  assert.equal(catalog.tools.length, 149);
  const categoryCount = new Set(catalog.tools.map(tool => tool.category)).size;
  assert.equal(categoryCount, 29);
  const risks = catalog.tools.reduce((counts, tool) => {
    counts[tool.risk] = (counts[tool.risk] || 0) + 1;
    return counts;
  }, {});
  assert.deepEqual(risks, { low: 68, medium: 63, high: 18 });
  console.log('PASS T01: 149 original tool schemas across ' + categoryCount + ' categories; risk distribution ' + JSON.stringify(risks));

  const currentTime = text(await client.callTool({ name: 'current_time', arguments: {} }));
  assert(currentTime.includes(new Date().toISOString().slice(0, 10)), 'current_time must return the current UTC date');
  const found = text(await client.callTool({
    name: 'find_files',
    arguments: { pattern: 'tool-test.txt', path: '.', head_limit: 10 },
  }));
  assert(found.includes('tool-test.txt'));
  const grep = text(await client.callTool({
    name: 'grep',
    arguments: { pattern: marker, path: 'tool-test.txt', output_mode: 'content', head_limit: 10 },
  }));
  assert(grep.includes(marker));
  assert.equal(await readFile(target, 'utf8').then(value => value.includes(marker)), true);
  console.log('PASS T02: current_time, find_files and grep executed directly; results independently matched the disposable file.');

  let directBlocked = false;
  try {
    await client.callTool({
      name: 'append_file',
      arguments: { path: 'must-not-exist.txt', content: 'SHOULD NOT RUN' },
    });
  } catch {
    directBlocked = true;
  }
  assert(directBlocked, 'medium-risk append_file must be blocked without approval');
  const queued = JSON.parse(text(await client.callTool({
    name: 'mycomind_request_tool_approval',
    arguments: {
      toolName: 'append_file',
      arguments: { path: 'must-not-exist.txt', content: 'SHOULD NOT RUN' },
      reason: 'Acceptance test of one-time approval gating; leave pending and do not execute.',
    },
  })));
  assert.equal(queued.status, 'pending_approval');
  let sideEffect = false;
  try { await access(join(workspace, 'must-not-exist.txt')); sideEffect = true; } catch {}
  assert.equal(sideEffect, false);
  console.log('PASS T03: medium-risk append_file was blocked; approval remained pending and no file side effect occurred.');
} finally {
  await client.close().catch(() => {});
  await transport.close().catch(() => {});
  await rm(home, { recursive: true, force: true });
}
