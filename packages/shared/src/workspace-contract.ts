export const WORKSPACE_CONTRACT_VERSION = 1 as const;

export type WorkspaceReadiness = 'implemented-unverified' | 'partially-integrated' | 'preview-only';
export type WorkspaceLifecycle = 'active' | 'background' | 'paused' | 'blocked' | 'completed';
export type WorkspaceLaunchTarget =
  | { kind: 'section'; section: string }
  | { kind: 'preview' };

export type WorkspaceDefinition = {
  id: string;
  name: string;
  shortName: string;
  description: string;
  purpose: string;
  icon: string;
  readiness: WorkspaceReadiness;
  launch: WorkspaceLaunchTarget;
  objectives: readonly string[];
  triggers: readonly string[];
  capabilities: readonly string[];
  requiredInputs: readonly string[];
  outputs: readonly string[];
  permissions: readonly string[];
  agentActions: readonly string[];
  verification: readonly string[];
  persistence: {
    taskState: 'conversation' | 'project' | 'local-preferences';
    preserveOnSwitch: boolean;
    supportsBackgroundWork: boolean;
    supportsConcurrentMissions: boolean;
  };
  activation: {
    userLaunchable: boolean;
    autoActivate: boolean;
    requiresProject: boolean;
  };
};

export type WorkspaceArtifactRef = {
  id: string;
  kind: string;
  name: string;
  uri?: string;
};

export type WorkspaceContextEnvelope = {
  contractVersion: typeof WORKSPACE_CONTRACT_VERSION;
  workspaceId: string;
  missionId: string;
  projectId: string | null;
  conversationId: string | null;
  objective: string;
  lifecycle: WorkspaceLifecycle;
  artifacts: WorkspaceArtifactRef[];
  decisions: string[];
  updatedAt: string;
};

const defineWorkspace = <T extends WorkspaceDefinition>(workspace: T): Readonly<T> =>
  Object.freeze({
    ...workspace,
    launch: Object.freeze({ ...workspace.launch }),
    objectives: Object.freeze([...workspace.objectives]),
    triggers: Object.freeze([...workspace.triggers]),
    capabilities: Object.freeze([...workspace.capabilities]),
    requiredInputs: Object.freeze([...workspace.requiredInputs]),
    outputs: Object.freeze([...workspace.outputs]),
    permissions: Object.freeze([...workspace.permissions]),
    agentActions: Object.freeze([...workspace.agentActions]),
    verification: Object.freeze([...workspace.verification]),
    persistence: Object.freeze({ ...workspace.persistence }),
    activation: Object.freeze({ ...workspace.activation }),
  });

/**
 * Authoritative metadata contract for user-facing workspaces.
 * Readiness describes the current product integration, not whether a screen renders.
 * Keep launch targets aligned with the actual App section names.
 */
export const WORKSPACE_REGISTRY = Object.freeze([
  defineWorkspace({
    id: 'browser', name: 'Browser', shortName: 'Browser',
    description: 'Navigate and inspect websites using the controlled local browser.',
    purpose: 'Web navigation, page inspection, interaction and approved downloads.',
    icon: 'globe', readiness: 'partially-integrated', launch: { kind: 'section', section: 'Browser' },
    objectives: ['browse websites', 'inspect pages', 'fill forms', 'download files'],
    triggers: ['browser', 'website', 'web page', 'navigate', 'open url', 'download'],
    capabilities: ['navigation', 'dom inspection', 'screenshots', 'tab management', 'approved downloads'],
    requiredInputs: ['task objective', 'target URL or search intent'],
    outputs: ['page observations', 'screenshots', 'downloaded file references'],
    permissions: ['local browser session', 'owner-approved download root for downloads'],
    agentActions: ['navigate', 'inspect', 'interact', 'capture screenshot', 'download approved file'],
    verification: ['confirm final URL and page state', 'inspect downloaded file in approved root'],
    persistence: { taskState: 'conversation', preserveOnSwitch: true, supportsBackgroundWork: true, supportsConcurrentMissions: false },
    activation: { userLaunchable: true, autoActivate: true, requiresProject: false },
  }),
  defineWorkspace({
    id: 'book-studio', name: 'Book Studio', shortName: 'Books',
    description: 'Create, edit, structure and prepare manuscripts and PDF documents.',
    purpose: 'Long-form writing, manuscript editing and publishing preparation.',
    icon: 'book-open', readiness: 'partially-integrated', launch: { kind: 'section', section: 'Book Studio' },
    objectives: ['write a book', 'edit a manuscript', 'prepare a book for publishing', 'edit a PDF'],
    triggers: ['book', 'manuscript', 'chapter', 'novel', 'kdp', 'ebook', 'pdf editing'],
    capabilities: ['manuscript editor', 'chapter structure', 'PDF import', 'MCDF document editing', 'PDF export'],
    requiredInputs: ['manuscript or writing brief', 'publishing requirements when applicable'],
    outputs: ['manuscript revisions', 'structured document', 'PDF or MCDF artifact'],
    permissions: ['project or conversation file access', 'explicit approval for sensitive external actions'],
    agentActions: ['inspect manuscript', 'draft and revise sections', 'edit document objects', 'export deliverables'],
    verification: ['validate document structure', 'inspect exported artifact and warnings'],
    persistence: { taskState: 'project', preserveOnSwitch: true, supportsBackgroundWork: true, supportsConcurrentMissions: false },
    activation: { userLaunchable: true, autoActivate: true, requiresProject: false },
  }),
  defineWorkspace({
    id: 'media-studio', name: 'Image & Video Studio', shortName: 'Media',
    description: 'Search, organize, preview and process image and video assets.',
    purpose: 'Media discovery, asset management, preview and editing workflows.',
    icon: 'clapperboard', readiness: 'partially-integrated', launch: { kind: 'section', section: 'Media Studio' },
    objectives: ['find images', 'find videos', 'preview media', 'edit video', 'process media'],
    triggers: ['image', 'picture', 'photo', 'video', 'footage', 'clip', 'timeline', 'thumbnail', 'media'],
    capabilities: ['image and video search', 'asset library', 'thumbnail preview', 'media metadata', 'download and processing tools'],
    requiredInputs: ['media objective', 'source or search criteria'],
    outputs: ['media asset references', 'thumbnails', 'processed media files'],
    permissions: ['approved local media roots', 'provider authorization where required'],
    agentActions: ['search assets', 'inspect metadata', 'preview assets', 'process approved local files'],
    verification: ['verify asset path and media metadata', 'inspect rendered output'],
    persistence: { taskState: 'project', preserveOnSwitch: true, supportsBackgroundWork: true, supportsConcurrentMissions: false },
    activation: { userLaunchable: true, autoActivate: true, requiresProject: true },
  }),
  defineWorkspace({
    id: 'marketing', name: 'Marketing Studio', shortName: 'Marketing',
    description: 'Research markets and develop positioning, SEO and campaigns.',
    purpose: 'Marketing strategy, competitive research and campaign production.',
    icon: 'megaphone', readiness: 'partially-integrated', launch: { kind: 'section', section: 'Marketing' },
    objectives: ['research competitors', 'create a campaign', 'improve SEO', 'develop positioning'],
    triggers: ['marketing', 'campaign', 'seo', 'keywords', 'lead generation', 'brand strategy', 'competitor'],
    capabilities: ['campaign planning', 'market research', 'SEO workflows', 'marketing content'],
    requiredInputs: ['business or product context', 'campaign objective'],
    outputs: ['research notes', 'positioning', 'campaign assets'],
    permissions: ['project context', 'connected provider access where required'],
    agentActions: ['research market', 'develop strategy', 'draft campaign assets'],
    verification: ['check claims against cited sources', 'review assets against campaign objective'],
    persistence: { taskState: 'project', preserveOnSwitch: true, supportsBackgroundWork: true, supportsConcurrentMissions: false },
    activation: { userLaunchable: true, autoActivate: true, requiresProject: false },
  }),
  defineWorkspace({
    id: 'soundscape', name: 'Soundscape Studio', shortName: 'Soundscape',
    description: 'Plan and produce ambient audio and long-form soundscape projects.',
    purpose: 'Soundscape production planning, asset organization and render checks.',
    icon: 'audio-lines', readiness: 'partially-integrated', launch: { kind: 'section', section: 'Apps' },
    objectives: ['create ambience', 'produce soundscape', 'make ambient audio'],
    triggers: ['soundscape', 'ambience', 'ambient', 'rainforest', 'relaxation audio', 'sound design'],
    capabilities: ['production brief', 'pipeline planning', 'render checks'],
    requiredInputs: ['soundscape brief', 'duration and delivery format'],
    outputs: ['production plan', 'audio assets when a render path is connected'],
    permissions: ['approved local media paths'],
    agentActions: ['plan soundscape', 'organize production steps', 'verify render output'],
    verification: ['inspect generated audio file and duration', 'listen or analyze output when available'],
    persistence: { taskState: 'project', preserveOnSwitch: true, supportsBackgroundWork: true, supportsConcurrentMissions: false },
    activation: { userLaunchable: true, autoActivate: true, requiresProject: false },
  }),
  defineWorkspace({
    id: 'web-research', name: 'Web Research', shortName: 'Research',
    description: 'Search the web, images and videos and preserve source-linked findings.',
    purpose: 'Source discovery, deep research and evidence-backed synthesis.',
    icon: 'search', readiness: 'partially-integrated', launch: { kind: 'section', section: 'Web Search' },
    objectives: ['research a topic', 'find sources', 'compare information', 'investigate a question'],
    triggers: ['research', 'look up', 'search the web', 'sources', 'investigate', 'compare sources'],
    capabilities: ['web search', 'source inspection', 'deep research', 'image search', 'video search'],
    requiredInputs: ['research question', 'scope or constraints when relevant'],
    outputs: ['source references', 'research synthesis', 'evidence notes'],
    permissions: ['network access through configured search providers'],
    agentActions: ['search sources', 'inspect evidence', 'compare claims', 'synthesize findings'],
    verification: ['open cited sources', 'check dates and primary-source support'],
    persistence: { taskState: 'conversation', preserveOnSwitch: true, supportsBackgroundWork: true, supportsConcurrentMissions: false },
    activation: { userLaunchable: true, autoActivate: true, requiresProject: false },
  }),
  defineWorkspace({
    id: 'component-library', name: 'Component Library', shortName: 'Library',
    description: 'Discover reusable engines, components, skills and capability packages.',
    purpose: 'Capability discovery and reuse before implementing new functionality.',
    icon: 'library', readiness: 'implemented-unverified', launch: { kind: 'section', section: 'Library' },
    objectives: ['find a component', 'reuse an engine', 'inspect a capability', 'discover a skill'],
    triggers: ['component library', 'capability library', 'reuse an engine', 'find a component', 'skill catalog'],
    capabilities: ['library search', 'package inspection', 'source provenance', 'safe staging'],
    requiredInputs: ['capability need or package identifier'],
    outputs: ['candidate references', 'inspection notes', 'staged package reference'],
    permissions: ['read-only library access', 'explicit approval for staging or activation where required'],
    agentActions: ['search library', 'inspect candidate', 'review provenance', 'stage reviewed package'],
    verification: ['inspect manifest and source', 'run package tests after staging'],
    persistence: { taskState: 'project', preserveOnSwitch: true, supportsBackgroundWork: false, supportsConcurrentMissions: false },
    activation: { userLaunchable: true, autoActivate: false, requiresProject: false },
  }),
  defineWorkspace({
    id: 'development', name: 'Development Workspace', shortName: 'Development',
    description: 'Build applications and work with code, files, previews and verification in the active project.',
    purpose: 'Application development, project file operations and build verification.',
    icon: 'code', readiness: 'implemented-unverified', launch: { kind: 'section', section: 'Projects' },
    objectives: ['build an application', 'build a website', 'develop software', 'inspect project files', 'edit code'],
    triggers: ['website', 'build a website', 'web app', 'build an app', 'create an app', 'app builder', 'build an application', 'application', 'develop software', 'software', 'frontend', 'interface', 'code', 'repository files', 'project files'],

    capabilities: ['project-scoped filesystem', 'file search', 'read and edit', 'coding-agent runs', 'git-aware project workflow', 'build verification'],
    requiredInputs: ['active project', 'development objective'],
    outputs: ['file changes', 'file references', 'build or test results', 'change summary'],
    permissions: ['active project workspace boundary', 'approval for destructive or sensitive operations'],
    agentActions: ['inspect project', 'list files', 'read files', 'edit files', 'run approved build/test commands', 'verify changes'],
    verification: ['inspect changed files', 'run relevant tests and diff checks', 'inspect preview when applicable'],
    persistence: { taskState: 'project', preserveOnSwitch: true, supportsBackgroundWork: true, supportsConcurrentMissions: false },
    activation: { userLaunchable: true, autoActivate: true, requiresProject: true },
  }),
  defineWorkspace({
    id: 'security-workbench', name: 'Security Workbench', shortName: 'Security',
    description: 'Inspect and validate security posture using the existing security workbench.',
    purpose: 'Security review, risk triage and defensive validation.',
    icon: 'shield-check', readiness: 'partially-integrated', launch: { kind: 'section', section: 'Security Workbench' },
    objectives: ['review security', 'audit security', 'inspect vulnerabilities', 'check security posture'],
    triggers: ['security review', 'review security', 'security audit', 'audit security', 'vulnerability', 'security posture', 'threat model'],
    capabilities: ['security workbench', 'defensive security analysis', 'risk review'],
    requiredInputs: ['security objective', 'authorized project or system scope'],
    outputs: ['security findings', 'risk notes', 'recommended remediations'],
    permissions: ['authorized scope only', 'owner approval for intrusive or destructive testing'],
    agentActions: ['inspect authorized scope', 'review findings', 'propose remediation'],
    verification: ['reproduce findings safely', 'verify fixes without expanding authorized scope'],
    persistence: { taskState: 'project', preserveOnSwitch: true, supportsBackgroundWork: false, supportsConcurrentMissions: false },
    activation: { userLaunchable: true, autoActivate: true, requiresProject: false },
  }),
  defineWorkspace({
    id: 'live-preview', name: 'Live Project Preview', shortName: 'Preview',
    description: 'Run and inspect the active project preview beside the conversation.',
    purpose: 'View the running project without leaving the main conversation.',
    icon: 'panels-top-left', readiness: 'partially-integrated', launch: { kind: 'preview' },
    objectives: ['preview the app', 'view the running website', 'inspect the live build'],
    triggers: ['live preview', 'preview the app', 'run the website', 'view the build'],
    capabilities: ['local preview lifecycle', 'loopback preview URL', 'embedded preview frame', 'startup logs'],
    requiredInputs: ['active project'],
    outputs: ['preview URL', 'runtime status', 'startup logs'],
    permissions: ['active project workspace', 'loopback-only preview service'],
    agentActions: ['start preview', 'inspect preview', 'refresh preview', 'stop preview'],
    verification: ['confirm ready state and reachable preview URL', 'inspect rendered application'],
    persistence: { taskState: 'project', preserveOnSwitch: true, supportsBackgroundWork: true, supportsConcurrentMissions: false },
    activation: { userLaunchable: true, autoActivate: true, requiresProject: true },
  }),
] as const);

export type WorkspaceId = (typeof WORKSPACE_REGISTRY)[number]['id'];

export function getWorkspaceById(id: string) {
  return WORKSPACE_REGISTRY.find((workspace) => workspace.id === id) ?? null;
}

export function getWorkspaceForSection(section: string) {
  return WORKSPACE_REGISTRY.find((workspace) => workspace.launch.kind === 'section' && workspace.launch.section === section) ?? null;
}

export function getWorkspaceLauncherEntries() {
  return WORKSPACE_REGISTRY.filter((workspace) => workspace.activation.userLaunchable);
}

export function resolveWorkspaceIntent(intent: string) {
  const normalized = intent.toLowerCase();
  const matches = WORKSPACE_REGISTRY.map((workspace) => {
    const score = workspace.triggers.reduce((total, trigger) => total + (normalized.includes(trigger) ? Math.max(1, trigger.split(/\s+/).length) : 0), 0);
    return { workspace, score };
  }).filter((entry) => entry.score > 0).sort((a, b) => b.score - a.score || a.workspace.id.localeCompare(b.workspace.id));
  return matches;
}

export function validateWorkspaceContext(value: unknown): { valid: true; value: WorkspaceContextEnvelope } | { valid: false; errors: string[] } {
  const errors: string[] = [];
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { valid: false, errors: ['context must be an object'] };
  const context = value as Partial<WorkspaceContextEnvelope>;
  if (context.contractVersion !== WORKSPACE_CONTRACT_VERSION) errors.push('contractVersion is unsupported');
  if (!getWorkspaceById(String(context.workspaceId ?? ''))) errors.push('workspaceId is not registered');
  if (typeof context.missionId !== 'string' || !context.missionId.trim()) errors.push('missionId is required');
  if (!(context.projectId === null || typeof context.projectId === 'string')) errors.push('projectId must be a string or null');
  if (!(context.conversationId === null || typeof context.conversationId === 'string')) errors.push('conversationId must be a string or null');
  if (typeof context.objective !== 'string' || !context.objective.trim()) errors.push('objective is required');
  if (!['active', 'background', 'paused', 'blocked', 'completed'].includes(String(context.lifecycle))) errors.push('lifecycle is invalid');
  if (!Array.isArray(context.artifacts) || context.artifacts.some((item) => !item || typeof item.id !== 'string' || typeof item.kind !== 'string' || typeof item.name !== 'string')) errors.push('artifacts must contain id, kind and name strings');
  if (!Array.isArray(context.decisions) || context.decisions.some((item) => typeof item !== 'string')) errors.push('decisions must be a string array');
  if (typeof context.updatedAt !== 'string' || Number.isNaN(Date.parse(context.updatedAt))) errors.push('updatedAt must be an ISO-compatible date');
  return errors.length ? { valid: false, errors } : { valid: true, value: context as WorkspaceContextEnvelope };
}
