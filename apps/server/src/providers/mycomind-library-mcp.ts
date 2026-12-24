import '../config/paths';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { cp, lstat, mkdir, readFile, readdir, realpath, rm, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';

type Item = { name: string; version?: string; description?: string; kind?: string; category?: string; path: string; has_dist?: boolean; has_types?: boolean; license_status?: string; stage_allowed?: boolean; stage_mode?: string };
type Component = { name: string; package: string; category: string; import: string; sourcePath: string; sourceFile: string; manifestFile: string; runtime: string; license: string; status: string; notes: string };
const root = resolve(process.env.MYCOMIND_LIBRARY_ROOT || process.cwd());
const indexPath = resolve(process.env.MYCOMIND_LIBRARY_INDEX || join(process.cwd(), 'packages/component-foundry/library-index.json'));
const projectRoot = resolve(process.env.MYCOMIND_PROJECT_PATH || join(process.env.MYCOMIND_HOME || join(homedir(), '.mycomind'), 'tool-workspace'));
const projectsRoot = resolve(process.env.MYCOMIND_PROJECTS_ROOT || join(process.cwd(), 'workspace/projects'));
const server = new Server({ name: 'mycomind-library', version: '1.1.0' }, { capabilities: { tools: {} } });
let items: Item[] = [];
try { const raw = JSON.parse(await readFile(indexPath, 'utf8')); items = Array.isArray(raw.items) ? raw.items : []; }
catch (error) { console.error('Could not load MycoMind library index:', error); }

const components: Component[] = [
  { name:'VoiceControl', package:'@mycomind/voice-agent-components', category:'Voice / Controls', import:'<mycomind-voice-control>', sourcePath:'packages/voice-agent-components', sourceFile:'voice-control.js', manifestFile:'package.json', runtime:'Framework-neutral web component', license:'MIT', status:'copied-and-ready', notes:'Accessible microphone, push-to-talk/hands-free mode, mute, stop and transcript controls. The host must manage audio capture, transcription, speech synthesis, permissions and conversation submission.' },
  ...['Button','IconButton','Badge','Card','Skeleton','EmptyState','Alert'].map(name => ({ name, package:'@mycomind/ui-components', category:'UI / Foundation', import:name, sourcePath:'packages/mycomind-ui-components', sourceFile:'src/components/primitives.tsx', manifestFile:'package.json', runtime:'React 18.2+', license:'MIT', status:'copied-and-ready', notes:'Foundational accessible UI primitive. Prefer this package over creating a new equivalent.' })),
  ...['TextField','TextAreaField','Checkbox','Switch'].map(name => ({ name, package:'@mycomind/ui-components', category:'UI / Forms', import:name, sourcePath:'packages/mycomind-ui-components', sourceFile:'src/components/fields.tsx', manifestFile:'package.json', runtime:'React 18.2+', license:'MIT', status:'copied-and-ready', notes:'Form control; preserve labels, controlled state and keyboard semantics.' })),
  { name:'Dialog', package:'@mycomind/ui-components', category:'UI / Overlays', import:'Dialog', sourcePath:'packages/mycomind-ui-components', sourceFile:'src/components/overlay.tsx', manifestFile:'package.json', runtime:'React 18.2+', license:'MIT', status:'copied-and-ready', notes:'Modal dialog presentation; inspect keyboard and focus behavior before using in critical flows.' },
  ...['AppShell','Sidebar','NavItem','Tabs'].map(name => ({ name, package:'@mycomind/ui-components', category:'UI / Navigation', import:name, sourcePath:'packages/mycomind-ui-components', sourceFile:'src/components/navigation.tsx', manifestFile:'package.json', runtime:'React 18.2+', license:'MIT', status:'copied-and-ready', notes:'Application navigation and layout primitives. Adapt styling to the host application.' })),
  { name:'DataTable', package:'@mycomind/ui-components', category:'UI / Data', import:'DataTable', sourcePath:'packages/mycomind-ui-components', sourceFile:'src/components/data-table.tsx', manifestFile:'package.json', runtime:'React 18.2+', license:'MIT', status:'copied-and-ready', notes:'Basic paginated data table. Use it unless advanced virtualization is genuinely needed.' },
  { name:'StatCard', package:'@mycomind/ui-components', category:'UI / Data', import:'StatCard', sourcePath:'packages/mycomind-ui-components', sourceFile:'src/components/workflow.tsx', manifestFile:'package.json', runtime:'React 18.2+', license:'MIT', status:'copied-and-ready', notes:'KPI summary card.' },
  { name:'Progress', package:'@mycomind/ui-components', category:'UI / Data', import:'Progress', sourcePath:'packages/mycomind-ui-components', sourceFile:'src/components/feedback.tsx', manifestFile:'package.json', runtime:'React 18.2+', license:'MIT', status:'copied-and-ready', notes:'Labeled progress indicator.' },
  ...['Sparkline','BarChart'].map(name => ({ name, package:'@mycomind/ui-components', category:'UI / Charts', import:name, sourcePath:'packages/mycomind-ui-components', sourceFile:'src/components/data-viz.tsx', manifestFile:'package.json', runtime:'React 18.2+', license:'MIT', status:'copied-and-ready', notes:'Lightweight charts with no mandatory hosted service.' })),
  ...['SearchInput','FilterBar'].map(name => ({ name, package:'@mycomind/ui-components', category:'UI / Data', import:name, sourcePath:'packages/mycomind-ui-components', sourceFile:'src/components/data-viz.tsx', manifestFile:'package.json', runtime:'React 18.2+', license:'MIT', status:'copied-and-ready', notes:'Search and filtering controls with controlled values.' })),
  ...['DropdownMenu','Tooltip','Popover','Drawer','CommandPalette'].map(name => ({ name, package:'@mycomind/ui-components', category:'UI / Interactions', import:name, sourcePath:'packages/mycomind-ui-components', sourceFile:'src/components/interactions.tsx', manifestFile:'package.json', runtime:'React 18.2+', license:'MIT', status:'copied-and-ready', notes:name==='CommandPalette'?'Global searchable command launcher with keyboard navigation; useful for application-wide actions.':'Composable interaction primitive; inspect component props and controlled-state behavior before use.' })),
  ...['StepProgress','Timeline','StatCard'].filter(name => name !== 'StatCard').map(name => ({ name, package:'@mycomind/ui-components', category:'UI / Workflow', import:name, sourcePath:'packages/mycomind-ui-components', sourceFile:'src/components/workflow.tsx', manifestFile:'package.json', runtime:'React 18.2+', license:'MIT', status:'copied-and-ready', notes:'Workflow progress and activity timeline primitives.' })),
  ...['ToastProvider','useToast'].map(name => ({ name, package:'@mycomind/ui-components', category:'UI / Feedback', import:name, sourcePath:'packages/mycomind-ui-components', sourceFile:'src/components/feedback.tsx', manifestFile:'package.json', runtime:'React 18.2+', license:'MIT', status:'copied-and-ready', notes:'Toast notifications and hook-based feedback.' })),
  ...['ChatMessageList','ChatComposer','AgentActivity','ApprovalCard'].map(name => ({ name, package:'@mycomind/ui-components', category:'UI / AI', import:name, sourcePath:'packages/mycomind-ui-components', sourceFile:'src/components/ai.tsx', manifestFile:'package.json', runtime:'React 18.2+', license:'MIT', status:'copied-and-ready', notes:'Presentation components only. The host application must provide model/runtime wiring, event streaming and real approval enforcement.' })),
  ...['FileDropzone','DocumentWorkspace','DocumentPageList','ReviewNote'].map(name => ({ name, package:'@mycomind/ui-components', category:'UI / Documents', import:name, sourcePath:'packages/mycomind-ui-components', sourceFile:'src/components/documents.tsx', manifestFile:'package.json', runtime:'React 18.2+', license:'MIT', status:'copied-and-ready', notes:'Document presentation and file selection only; upload transport, OCR, malware scanning and persistence remain host responsibilities.' })),
  ...['ProceduralStatusBadge','SourceCitation','EvidenceExhibitCard','EvidenceTimeline','ClaimEvidenceMatrix','CaseAuditTrail','SourceProvenancePanel','DocumentComparison','DocumentAnnotationList'].map(name => ({ name, package:'@mycomind/legal-evidence-components', category:'Legal / Evidence UI', import:name, sourcePath:'packages/legal-evidence-components', sourceFile:'src/components.tsx', manifestFile:'package.json', runtime:'React 18.2+', license:'MIT', status:'copied-and-ready', notes:'Evidence presentation only. These components do not verify truth, legal sufficiency or deadlines.' })),
  ...['Advanced Data Grid','Advanced Filters','Cascader','Kanban','Event Calendar','Gantt','ReUI Timeline','ReUI Stepper','Sortable','Tree','Signature Pad','File Type','Date Selector','Phone Input','Number Field','Icon Stack'].map(name => ({ name, package:'MycoMind Component Foundry / ReUI source', category:'ReUI / Advanced', import:name, sourcePath:'packages/component-foundry', sourceFile:'sandbox/src/components/reui/', manifestFile:'sandbox/package.json', runtime:'React 19 / Tailwind CSS v4 / Base UI', license:'MIT', status:'source-reference', notes:'Curated source reference, not a drop-in package. Inspect imports, dependencies, keyboard behavior and accessibility before adapting. Do not copy the whole sandbox into an app.' })),
  { name:'Assistant UI', package:'@assistant-ui/react', category:'Specialist / AI Chat', import:'@assistant-ui/react', sourcePath:'packages/component-foundry', sourceFile:'integrations/src/import-smoke.tsx', manifestFile:'integrations/package.json', runtime:'React 18.3.1 isolated workspace', license:'MIT', status:'specialist-isolated', notes:'Advanced chat and tool-call UI. Needs a MycoMind runtime adapter; not connected to a model by itself.' },
  { name:'Tremor', package:'@tremor/react', category:'Specialist / Analytics', import:'@tremor/react', sourcePath:'packages/component-foundry', sourceFile:'integrations/src/import-smoke.tsx', manifestFile:'integrations/package.json', runtime:'React 18 only in the inspected version', license:'Apache-2.0', status:'specialist-isolated', notes:'Dashboard charts and KPI components. Keep isolated from the React 19 starter until peer compatibility is verified.' },
  { name:'Plate Editor', package:'platejs', category:'Specialist / Writing', import:'platejs', sourcePath:'packages/component-foundry', sourceFile:'integrations/src/import-smoke.tsx', manifestFile:'integrations/package.json', runtime:'React 18.3.1 isolated workspace', license:'MIT for inspected platejs package', status:'specialist-isolated', notes:'Rich-text editor framework. Review individual @platejs plugin licenses before copying source; not a PDF engine.' }
];

function matchItem(value: string) {
  const needle = searchable(value.trim());
  return items.find(item => searchable(item.name) === needle || searchable(item.path) === needle)
    || items.find(item => searchable(item.name).includes(needle) || searchable(item.path).includes(needle));
}
function searchable(value: string) { return value.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[-_/]+/g, ' ').toLowerCase(); }
function matchComponent(value: string) {
  const needle = searchable(value.trim());
  return components.find(component => searchable(component.name) === needle || searchable(component.package) === needle)
    || components.find(component => searchable(component.name).includes(needle) || searchable(component.package).includes(needle));
}
function itemDir(item: Item) {
  const path = resolve(root, item.path);
  if (path !== root && !path.startsWith(root + sep)) throw new Error('Library item path escapes the approved library root.');
  return path;
}
function componentItem(component: Component): Item {
  return { name:component.name, category:component.category, kind:'component', path:component.sourcePath, description:component.notes };
}
function slug(value: string) { return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'library-item'; }
const toolDefs = [
  { name: 'mycomind_library_search', description: 'Search the MycoMind Unified engine catalog and named UI components. Use before building a capability from scratch. Returns package, import name, runtime compatibility, license and maturity for component matches.', inputSchema: { type: 'object', properties: { query: { type: 'string' }, category: { type: 'string' }, limit: { type: 'integer', minimum: 1, maximum: 30 } }, required: ['query'], additionalProperties: false } },
  { name: 'mycomind_library_list', description: 'List MycoMind Unified engines, packages and named UI components, optionally filtered by category.', inputSchema: { type: 'object', properties: { category: { type: 'string' }, limit: { type: 'integer', minimum: 1, maximum: 200 } }, additionalProperties: false } },
  { name: 'mycomind_library_inspect', description: 'Inspect a library item or named component before reuse. Returns README, package manifest, license information, component import, runtime and source folder.', inputSchema: { type: 'object', properties: { item: { type: 'string', description: 'Exact component/package name or relative library path.' } }, required: ['item'], additionalProperties: false } },
  { name: 'mycomind_library_read_file', description: 'Read a source, API, test, README or license file from a catalogued library item. Read-only; files are limited to 500 KB.', inputSchema: { type: 'object', properties: { item: { type: 'string' }, file: { type: 'string', description: 'Relative path within the selected library item.' } }, required: ['item','file'], additionalProperties: false } },
  { name: 'mycomind_library_stage', description: 'Copy a selected catalogued library item into the active project at .mycomind/staged-library/<item>. Never overwrites an existing item, skips caches/secrets/symlinks, preserves licenses, and does not execute imported code. Internal-only first-party packages receive a no-redistribution notice; pending-review items remain blocked.', inputSchema: { type: 'object', properties: { item: { type: 'string' } }, required: ['item'], additionalProperties: false } }
] as const;
server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: toolDefs.map(t => ({ ...t, annotations: t.name === 'mycomind_library_stage' ? { readOnlyHint: false, destructiveHint: false, openWorldHint: false } : { readOnlyHint: true, destructiveHint: false, openWorldHint: false } })) }));
server.setRequestHandler(CallToolRequestSchema, async request => {
  const name = request.params.name;
  const args = (request.params.arguments || {}) as Record<string, unknown>;
  if (name === 'mycomind_library_search') {
    const rawQuery = String(args.query || '').trim();
    const normalizedQuery = searchable(rawQuery);
    const category = String(args.category || '').toLowerCase();
    const limit = Math.max(1, Math.min(30, Number(args.limit || 15)));
    const foundItems = items.filter(item => (!category || searchable(item.category || '').includes(searchable(category))) && searchable([item.name,item.description,item.category,item.path].join(' ')).includes(normalizedQuery));
    const foundComponents = components.filter(component => (!category || component.category.toLowerCase().includes(category)) && searchable([component.name,component.package,component.category,component.notes,component.runtime].join(' ')).includes(normalizedQuery));
    const results = [
      ...foundComponents.map(component => ({ type:'component', name:component.name, package:component.package, category:component.category, import:component.import, runtime:component.runtime, license:component.license, status:component.status, stage_allowed:true, notes:component.notes, sourcePath:component.sourcePath, sourceFile:component.sourceFile })),
      ...foundItems.map(item => ({ type:item.kind || 'library-item', name:item.name, version:item.version, description:(item.description || '').slice(0,1000), category:item.category, path:item.path, has_dist:item.has_dist, has_types:item.has_types, license_status:item.license_status, stage_allowed:item.stage_allowed, stage_mode:item.stage_mode }))
    ];
    return { content: [{ type: 'text', text: JSON.stringify({ count: results.length, items: results.slice(0, limit) }, null, 2) }] };
  }
  if (name === 'mycomind_library_list') {
    const category = String(args.category || '').toLowerCase();
    const limit = Math.max(1, Math.min(200, Number(args.limit || 120)));
    const found = [
      ...components.filter(item => !category || item.category.toLowerCase().includes(category)).map(item => ({ type:'component', name:item.name, package:item.package, category:item.category, runtime:item.runtime, status:item.status, stage_allowed:true })),
      ...items.filter(item => !category || (item.category || '').toLowerCase().includes(category)).map(item => ({ type:item.kind || 'library-item', name:item.name, version:item.version, category:item.category, path:item.path, has_dist:item.has_dist, has_types:item.has_types, license_status:item.license_status, stage_allowed:item.stage_allowed, stage_mode:item.stage_mode }))
    ];
    return { content: [{ type: 'text', text: JSON.stringify({ count: found.length, categories: [...new Set([...items.map(item => item.category || 'Other'),...components.map(item => item.category)])].sort(), items: found.slice(0, limit) }, null, 2) }] };
  }
  const itemName = String(args.item || '');
  const component = matchComponent(itemName);
  const item = component ? componentItem(component) : matchItem(itemName);
  if (!item) throw new Error('Library item or component not found. Search the catalog first.');
  const dir = itemDir(item);
  if (name === 'mycomind_library_inspect') {
    const files: Record<string,string> = {};
    const manifest = component?.manifestFile || 'package.json';
    const candidates = ['README.md',manifest,'LICENSE','LICENSE.md','LICENSE-MAILMYPDF','LICENSE-STATUS.md','UPSTREAM-NOTICES.md','ENGINE-STATUS.md','STATUS.md'];
    for (const file of candidates) { try { files[file] = (await readFile(join(dir,file),'utf8')).slice(0,12000); } catch {} }
    const tree: string[] = [];
    async function walk(folder: string, prefix = '', depth = 0) {
      if (depth > 2 || tree.length >= 100) return;
      for (const entry of await readdir(folder,{withFileTypes:true})) {
        if (entry.isSymbolicLink() || ['node_modules','.git','.venv','__pycache__','dist'].includes(entry.name)) continue;
        tree.push(prefix + entry.name + (entry.isDirectory() ? '/' : ''));
        if (entry.isDirectory()) await walk(join(folder,entry.name),prefix + entry.name + '/',depth+1);
        if (tree.length >= 100) break;
      }
    }
    await walk(dir);
    return { content: [{ type: 'text', text: JSON.stringify({ item: { name:item.name, version:item.version, category:item.category, path:item.path, kind:item.kind, license_status:item.license_status, stage_allowed:item.stage_allowed, stage_mode:item.stage_mode }, component:component || null, absolutePath:dir, files, fileTree:tree }, null, 2) }] };
  }
  if (name === 'mycomind_library_read_file') {
    const file = String(args.file || '');
    if (!file || file.startsWith('/') || file.split(/[\\/]/).some(part => !part || part === '..' || part === '.')) throw new Error('Use a clean relative file path inside the selected library item.');
    if (/(^|[\\/])(?:\.env(?:\..*)?|credentials|secrets?)(?:$|[\\/])|\.(?:pem|key|p12|sqlite3?)$/i.test(file)) throw new Error('Credential and private data files cannot be read through the library bridge.');
    const target = resolve(dir,file);
    if (!target.startsWith(dir + sep)) throw new Error('File path escapes the selected library item.');
    const realBase = await realpath(dir), realTarget = await realpath(target);
    if (realTarget !== realBase && !realTarget.startsWith(realBase + sep)) throw new Error('Resolved file escapes the selected library item.');
    const info = await lstat(target);
    if (!info.isFile() || info.isSymbolicLink() || info.size > 500_000) throw new Error('Choose a regular text file no larger than 500 KB.');
    const content = await readFile(target,'utf8');
    if (content.includes('\0')) throw new Error('Binary files cannot be read through this tool.');
    return { content: [{ type: 'text', text: content }] };
  }
  if (name === 'mycomind_library_stage') {
    const project = resolve(projectRoot);
    const projectInfo = await stat(project).catch(() => null);
    if (!projectInfo?.isDirectory()) throw new Error('No active project workspace was supplied by MycoMind.');
    const realProject = await realpath(project);
    const realProjectsRoot = await realpath(projectsRoot).catch(() => null);
    const conversationsRoot = resolve(process.env.MYCOMIND_HOME || join(homedir(), '.mycomind'), 'workspace', 'conversations');
    const realConversationsRoot = await realpath(conversationsRoot).catch(() => null);
    const insideProjects = !!realProjectsRoot && realProject !== realProjectsRoot && realProject.startsWith(realProjectsRoot + sep);
    const insideConversations = !!realConversationsRoot && realProject !== realConversationsRoot && realProject.startsWith(realConversationsRoot + sep);
    if (!insideProjects && !insideConversations) throw new Error('Library staging is restricted to an active MycoMind project or private conversation workspace.');
    const metadataDir = resolve(project,'.mycomind');
    const destinationRoot = resolve(metadataDir,'staged-library');
    for (const folder of [metadataDir,destinationRoot]) {
      const existing = await lstat(folder).catch(() => null);
      if (existing?.isSymbolicLink()) throw new Error('Library staging refuses symlinked destination folders.');
      if (existing && !existing.isDirectory()) throw new Error('Library staging destination is not a directory.');
    }
    if (destinationRoot !== project && !destinationRoot.startsWith(project + sep)) throw new Error('Invalid project destination.');
    const destination = resolve(destinationRoot,slug(component ? component.name : item.name));
    if (!destination.startsWith(destinationRoot + sep)) throw new Error('Invalid staging destination.');
    if (await stat(destination).then(()=>true).catch(()=>false)) return { content: [{ type:'text',text:JSON.stringify({ staged:false, alreadyStaged:true, destination:relative(project,destination) }) }] };
    const licenseCandidates = ['LICENSE','LICENSE.md','LICENSE.txt','LICENSE-MAILMYPDF','LICENSE-STATUS.md'];
    let license = '';
    for (const candidate of licenseCandidates) { try { license = await readFile(join(dir,candidate),'utf8'); break; } catch {} }
    let licenseStatus = '';
    for (const candidate of ['LICENSE-STATUS.md','UPSTREAM-NOTICES.md','ENGINE-STATUS.md','STATUS.md']) { try { licenseStatus += '\n' + await readFile(join(dir,candidate),'utf8'); } catch {} }
    const foundryLicense = item.path.includes('packages/component-foundry');
    const internalOnly = item.license_status === 'internal-only';
    if (item.stage_allowed === false) throw new Error('This item is marked as pending source/authority review and cannot be staged automatically.');
    if (!license && !foundryLicense && !internalOnly) throw new Error('This item has no root license file. Inspect ownership/licensing status before staging it.');
    if (!internalOnly && /pending (?:licensing|ownership) review|ownership\/licensing review pending|do not publish/i.test(license + licenseStatus)) throw new Error('This item is marked as pending licensing or ownership review and cannot be staged automatically.');
    if (/(?:\bAGPL\b|\bGPL\b|\bSSPL\b|\bBUSL\b|Business Source License|source[- ]available|non[- ]commercial|no redistribution)/i.test(license)) throw new Error('This item uses a restricted or non-commercial license and cannot be staged automatically.');
    if (!internalOnly && !foundryLicense && !/(?:\bMIT\b|Apache License(?:, Version)?\s*2\.0|BSD(?:-3-Clause|-2-Clause)?|ISC License|Mozilla Public License.*2\.0)/i.test(license)) throw new Error('The license is not recognized as a permissive open-source license. Inspect it manually before reuse.');
    await mkdir(destinationRoot,{recursive:true});
    let count=0, bytes=0;
    const skip = new Set(['.git','node_modules','.venv','__pycache__','.pytest_cache','.ruff_cache','.mypy_cache','.next','coverage']);
    async function copyTree(from: string, to: string) {
      const entries = await readdir(from,{withFileTypes:true});
      await mkdir(to,{recursive:true});
      for (const entry of entries) {
        if (entry.isSymbolicLink() || skip.has(entry.name) || entry.name === '.DS_Store' || /^\.env(?:\.|$)/i.test(entry.name) || /(?:^|[._-])(?:secrets?|credentials?|api[-_.]?keys?|private[-_.]?keys?|id_rsa|id_ed25519)(?:[._-]|$)/i.test(entry.name) || /^(?:auth[-_.]?)?tokens?\.(?:json|txt|env)$/i.test(entry.name)) continue;
        const source = join(from,entry.name), target = join(to,entry.name);
        if (entry.isDirectory()) await copyTree(source,target);
        else if (entry.isFile()) {
          const info = await lstat(source);
          if (info.size > 5_000_000) continue;
          count++; bytes += info.size;
          if (count > 1500 || bytes > 30_000_000) throw new Error('Library item exceeds the staging safety limit (1,500 files / 30 MB).');
          await cp(source,target);
        }
      }
    }
    try { await copyTree(dir,destination); if (internalOnly) { const notice = '# Internal MycoMind source\n\nThis package was staged from the owner’s MycoMind library for use in an owner-controlled project. This notice does not grant a public or third-party redistribution license. Review ownership and licensing before publishing or redistributing this package or derivative source.\n'; await (await import('node:fs/promises')).writeFile(join(destination,'INTERNAL-SOURCE-NOTICE.md'),notice,'utf8'); } } catch (error) { await rm(destination,{recursive:true,force:true}).catch(()=>{}); throw error; }
    return { content: [{ type:'text',text:JSON.stringify({ staged:true, item:component ? component.name : item.name, destination:relative(project,destination), files:count, bytes, executed:false, licensePreserved:true, internalOnly },null,2) }] };
  }
  throw new Error('Unknown MycoMind library tool.');
});
await server.connect(new StdioServerTransport());
