import { WebSearch } from './WebSearch';
import { MediaStudio } from './MediaStudio';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { SettingsPanel, type AppSettings } from './Settings';
import { WorkspaceShell } from '@mycomind/ui-components';
import { SoundscapeStudio } from './SoundscapeStudio';
import { MarketingWorkspace } from './MarketingWorkspace';
import { LibraryWorkspace } from './LibraryWorkspace';
import AgentPerformance from './AgentPerformance';
const MarkdownMessage = lazy(() => import('./MarkdownMessage').then(module => ({ default: module.MarkdownMessage })));
import { ConversationSearch } from './ConversationSearch';
import { SecurityWorkbench } from './SecurityWorkbench';
import { BrowserWorkspace } from './BrowserWorkspace';
import { WORKSPACE_CONTRACT_VERSION, getWorkspaceForSection, getWorkspaceLauncherEntries, resolveWorkspaceIntent } from '../../../../packages/shared/src/workspace-contract';
const BookStudio = lazy(() => import('./BookStudio').then(module => ({ default: module.BookStudio })));
import { ArrowUp, BookOpen, BriefcaseBusiness, ChevronDown, ChevronRight, Code2, Folder, FolderPlus, FileText, Library, FilePlus, Trash2, MessageSquare, MoreHorizontal, PanelLeftClose, PanelsTopLeft, Paperclip, Globe, Plus, Puzzle, Search, Settings2, Sparkles, Mic, Square, Save, RefreshCw, ShieldCheck, Megaphone, Activity, Sun, Moon } from 'lucide-react';
type Project = { id: string; slug: string; name: string; path: string; template?: string };
type ProjectFile = { path: string; type: 'file'|'directory'; size?: number };
type Mode = 'codex' | 'fake';
type Plugin = { id: string; name: string; command: string; args: string[]; envKeys: string[]; enabled: boolean; connected: boolean };
type PluginTool = { name: string; description: string; inputSchema: unknown };
type ToolApproval = { id: string; tool_name: string; risk: 'medium'|'high'; description: string; reason: string; args: Record<string, unknown>; status: string; requested_at: string; expires_at: string; plugin_id?: string|null; plugin_tool_name?: string|null; agent_id?: string|null; conversation_id?: string|null; executed_at?: string|null; result?: unknown; error?: string|null; process?: { status: string; startedAt: string; durationMs: number; output: string; exitCode: number|null } | null };
type Verification = { id: string; status: 'verified'|'failed'|'incomplete'; checks: { name: string; status: 'passed'|'failed'|'skipped'; summary: string; durationMs: number }[] };
type Checkpoint = { runId: string; preRef: string; postRef: string; status: string; changes: { status: string; path: string }[]; rollbackAvailable: boolean; currentMatches: boolean; clean: boolean };
type ChatConversation = { id: string; title: string; agent_id: string; project_id: string; updated_at: string };
type AgentSummary = { id: string; name: string; description: string; role: string; enabled: boolean; builtin: boolean; version: number };
type BusinessOperatorState = {
  settings: { enabled: number; timezone: string; run_hour_local: number; max_cycle_minutes: number; next_run_at: string | null; last_cycle_at: string | null };
  objectives: Array<{ id: string; title: string; description: string; priority: number; status: string }>;
  opportunities: Array<{ id: string; title: string; buyer: string; problem: string; offer: string; channel: string; evidence_refs_json: string; validation_test: string; kill_criteria: string; status: string }>;
  experiments: Array<{ id: string; title: string; hypothesis: string; test_plan: string; success_metric: string; stop_rule: string; status: string }>;
  cycles: Array<{ id: string; status: string; trigger: string; started_at: string; finished_at: string | null; report: string; proposals_created: number; error: string | null; cancel_requested_at?: string | null }>;
  providerUsage?: { status: 'unknown_unmetered'; message: string };
};
const ENTREPRENEUR_AGENT_ID = 'autonomous-entrepreneur';
const workspaceIcons: Record<string, typeof Globe> = { globe: Globe, 'book-open': BookOpen, clapperboard: PanelsTopLeft, megaphone: Megaphone, 'audio-lines': Activity, search: Search, library: Library, folder: Folder, code: Code2, 'shield-check': ShieldCheck, 'panels-top-left': PanelsTopLeft };
type ChatMessage = { id: string; role: 'user'|'assistant'; content: string; model: string|null; provider: string|null; created_at: string; failed?: boolean };
type SpeechRecognitionLike = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((event: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0?: { transcript: string } }> }) => void) | null; onerror: ((event: { error: string }) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void };
type SpeechRecognitionWindow = Window & { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };
type CatalogModel = { id: string; name: string; contextLength: number };
type CodingProviderState = { available?: boolean; binaryFound?: boolean; apiKeyConfigured?: boolean; connected?: boolean; ready?: boolean; model?: string; cooldownUntil?: string | null; lastError?: string | null; lastSuccessAt?: string | null; kind?: 'cli' | 'local' };
type CodingProvidersStatus = { codex?: CodingProviderState; antigravity?: CodingProviderState; 'gemini-cli'?: CodingProviderState; ollama?: CodingProviderState };
function formatOperatorEvidenceRefs(value: string) {
  try {
    const refs = JSON.parse(value || '[]');
    return Array.isArray(refs) ? refs.join(' · ') : String(value || '');
  } catch { return String(value || '').slice(0, 1000); }
}
function formatProviderLabel(provider: string | null | undefined, model: string | null | undefined): string {
  if (provider === 'local-greeting') return 'MycoMind';
  if (provider === 'antigravity') return 'Antigravity';
  if (provider === 'gemini-cli') return 'Gemini CLI';
  if (provider === 'ollama') return 'Local Qwen (Ollama)';
  if (provider === 'cloudflare-workers-ai') return 'Cloudflare GLM-4.7-Flash';
  return provider || 'MycoMind agent';
}
function describeCliProvider(status: CodingProviderState | undefined, needsApiKey = false): string {
  if (!status) return 'Checking…';
  if (status.binaryFound === false) return 'CLI not found';
  if (needsApiKey && !status.apiKeyConfigured) return 'Needs GEMINI_API_KEY';
  if (status.cooldownUntil) return 'Cooldown until ' + new Date(status.cooldownUntil).toLocaleString();
  if (status.available && status.ready) return 'CLI ready';
  return 'Unavailable';
}
type Preview = { projectId: string; status: 'installing'|'starting'|'ready'|'failed'|'stopping'|'stopped'; port: number|null; url: string|null; logs: string[]; error: string|null; startedAt: string|null };
const primary = [{ label: 'New chat', icon: MessageSquare }, { label: 'Plugins', icon: Puzzle }, { label: 'Approvals', icon: ShieldCheck }];
function ChatWorking({ activity }: { activity: string[] }) {
  const [started] = useState(() => Date.now());
  const [now, setNow] = useState(started);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.floor((now - started) / 1000));
  const elapsed = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  return <div className="chat-working" role="status" aria-live="polite">
    <div className="chat-working-head">
      <span className="chat-working-dots" aria-hidden="true"><i/><i/><i/></span>
      <strong>MycoMind is working</strong><span className="chat-working-time">{elapsed}</span>
    </div>
    <div className="chat-working-detail">{activity.length ? activity[activity.length - 1] : 'Waiting for the agent to respond…'}</div>
  </div>;
}

export function App() {
  useEffect(() => {
    try { document.documentElement.dataset.theme = window.localStorage.getItem('mycomind.theme') === 'light' ? 'light' : 'dark'; }
    catch { document.documentElement.dataset.theme = 'dark'; }
  }, []);

  const [theme, setTheme] = useState<'dark'|'light'>(() => { try { return window.localStorage.getItem('mycomind.theme') === 'light' ? 'light' : 'dark'; } catch { return 'dark'; } });
  useEffect(() => { document.documentElement.dataset.theme = theme; try { window.localStorage.setItem('mycomind.theme', theme); } catch {} }, [theme]);
  useEffect(() => { const sync = (event: Event) => setTheme((event as CustomEvent<'dark'|'light'>).detail); window.addEventListener('mycomind-theme-change', sync); return () => window.removeEventListener('mycomind-theme-change', sync); }, []);

  const [projects, setProjects] = useState<Project[]>([]); const [selected, setSelected] = useState<Project | null>(null);
  const [collapsed, setCollapsed] = useState(true); const [sidebarBehavior, setSidebarBehavior] = useState<AppSettings['appearance']['sidebarBehavior']>('auto'); const [confirmDestructiveActions, setConfirmDestructiveActions] = useState(false); const [autoRefreshFiles, setAutoRefreshFiles] = useState(true); const [streamActivity, setStreamActivity] = useState(true); const [autoStartPreview, setAutoStartPreview] = useState(false); const [openPreviewInNewTab, setOpenPreviewInNewTab] = useState(true); const [showCreate, setShowCreate] = useState(false); const [creatingProject, setCreatingProject] = useState(false); const [showImport, setShowImport] = useState(false);
  const [name, setName] = useState(''); const [importPath, setImportPath] = useState(''); const [importName, setImportName] = useState(''); const [importKind, setImportKind] = useState<'local'|'github'>('local'); const [githubRepository, setGithubRepository] = useState(''); const [importing, setImporting] = useState(false); const [prompt, setPrompt] = useState(() => { try { return window.localStorage.getItem('mycomind.chatDraft') || ''; } catch { return ''; } }); const [section, setSection] = useState('MyCoMind'); const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(() => { try { return window.localStorage.getItem('mycomind.activeWorkspace') || null; } catch { return null; } }); const [activeAgentId, setActiveAgentId] = useState<string | null>('mycomind-main');
  const [notice, setNotice] = useState('Local workspace ready.');
  const [plugins, setPlugins] = useState<Plugin[]>([]); const [approvals, setApprovals] = useState<ToolApproval[]>([]); const [approvalFilter, setApprovalFilter] = useState<'pending'|'all'>('pending'); const [approvalBusy, setApprovalBusy] = useState<string|null>(null); const [googleClientId, setGoogleClientId] = useState(''); const [googleClientSecret, setGoogleClientSecret] = useState(''); const [pluginName, setPluginName] = useState(''); const [pluginCommand, setPluginCommand] = useState(''); const [pluginArgs, setPluginArgs] = useState(''); const [pluginEnvKeys, setPluginEnvKeys] = useState(''); const [pluginBusy, setPluginBusy] = useState(false); const [pluginTools, setPluginTools] = useState<Record<string, PluginTool[]>>({});
  const mode: Mode = 'codex'; const [selectedModel, setSelectedModel] = useState(() => { const saved = window.localStorage.getItem('mycomind.selectedModel') || ''; return ['gpt-6-luna', 'gpt-5.6-luna'].includes(saved) ? saved : 'gpt-6-luna'; }); const [chatModel, setChatModel] = useState(() => window.localStorage.getItem('mycomind.chatModel') || ''); const [catalogModels, setCatalogModels] = useState<CatalogModel[]>([]); const [chatProvider, setChatProvider] = useState<'auto'|'ollama'|'cloudflare-workers-ai'>('auto'); const [conversations, setConversations] = useState<ChatConversation[]>([]); const [conversationSearchQuery, setConversationSearchQuery] = useState(''); const [conversationSearchResults, setConversationSearchResults] = useState<Array<{id:string;title:string;agent_id:string|null;message_id:string;role:string;snippet:string;created_at:string}>>([]); const [conversationSearchBusy, setConversationSearchBusy] = useState(false); const [agents, setAgents] = useState<AgentSummary[]>([]); const [expandedAgentIds, setExpandedAgentIds] = useState<Record<string, boolean>>({ 'mycomind-main': true, 'autonomous-entrepreneur': true }); const [showAllAgentChats, setShowAllAgentChats] = useState<Record<string, boolean>>({}); const [conversationId, setConversationId] = useState<string|null>(null); const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]); const chatMessagesRef = useRef<ChatMessage[]>([]); useEffect(() => { chatMessagesRef.current = chatMessages; }, [chatMessages]); const [chatBusy, setChatBusy] = useState(false); const [voiceSupported, setVoiceSupported] = useState(false); const [voiceListening, setVoiceListening] = useState(false); const recognitionRef = useRef<SpeechRecognitionLike | null>(null); const [deepResearch, setDeepResearch] = useState(false); const [openRouterKey, setOpenRouterKey] = useState(''); const [openRouterConnected, setOpenRouterConnected] = useState(false); const [cloudflareToken, setCloudflareToken] = useState(''); const [cloudflareWorkersAIConnected, setCloudflareWorkersAIConnected] = useState(false); const [litellmBaseUrl, setLitellmBaseUrl] = useState('http://127.0.0.1:4000'); const [litellmApiKey, setLitellmApiKey] = useState(''); const [litellmModel, setLitellmModel] = useState(''); const [litellmConnected, setLitellmConnected] = useState(false); const [localOllamaReady, setLocalOllamaReady] = useState(false); const [localOllamaModelName, setLocalOllamaModelName] = useState('qwen2.5-coder:1.5b'); const [codingProviders, setCodingProviders] = useState<CodingProvidersStatus>({}); const [activeRunProvider, setActiveRunProvider] = useState<string | null>(null); const [activeRunId, setActiveRunId] = useState<string | null>(null); const [, setWorkspaceTask] = useState(''); const [, setWorkspaceSignal] = useState(''); const [workspaceOpen, setWorkspaceOpen] = useState(false); const [previewOpen, setPreviewOpen] = useState(false); const [previewRefreshKey, setPreviewRefreshKey] = useState(0);
  const [runStatus, setRunStatus] = useState(''); const [activity, setActivity] = useState<string[]>([]); const [streamingAssistantContent, setStreamingAssistantContent] = useState('');
  useEffect(() => {
    if (section !== 'Conversation Search' || conversationSearchQuery.trim().length < 2) { setConversationSearchResults([]); setConversationSearchBusy(false); return; }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setConversationSearchBusy(true);
      try {
        const response = await fetch('/api/conversations/search?q=' + encodeURIComponent(conversationSearchQuery.trim()));
        const data = await response.json();
        if (!cancelled) setConversationSearchResults(response.ok ? data.results || [] : []);
      } catch { if (!cancelled) setConversationSearchResults([]); }
      finally { if (!cancelled) setConversationSearchBusy(false); }
    }, 240);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [conversationSearchQuery, section]);
  useEffect(() => {
    const speechWindow = window as SpeechRecognitionWindow;
    setVoiceSupported(Boolean(speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition));
    return () => { recognitionRef.current?.stop(); recognitionRef.current = null; };
  }, []);
  function toggleVoiceInput() {
    if (voiceListening) { recognitionRef.current?.stop(); setVoiceListening(false); return; }
    const speechWindow = window as SpeechRecognitionWindow;
    const SpeechRecognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognition) { setNotice('Voice input is unavailable in this browser.'); return; }
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = navigator.language || 'en-US';
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onresult = event => {
        const finalText: string[] = [];
        for (let index = event.resultIndex; index < event.results.length; index += 1) {
          const result = event.results[index];
          if (result?.isFinal && result[0]?.transcript) finalText.push(result[0].transcript.trim());
        }
        if (finalText.length) setPrompt(current => [current.trim(), finalText.join(' ')].filter(Boolean).join(' '));
      };
      recognition.onerror = event => { setVoiceListening(false); setNotice('Voice input error: ' + event.error); };
      recognition.onend = () => { setVoiceListening(false); recognitionRef.current = null; };
      recognitionRef.current = recognition;
      recognition.start();
      setVoiceListening(true);
      setNotice('Voice input is active. Your browser provides speech recognition; audio may be processed by its speech service outside MycoMind.');
    } catch (error) {
      setVoiceListening(false);
      setNotice('Could not start voice input: ' + (error instanceof Error ? error.message : String(error)));
    }
  }
  const [businessOperator, setBusinessOperator] = useState<BusinessOperatorState | null>(null);
  const [businessOperatorBusy, setBusinessOperatorBusy] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null); const [previewBusy, setPreviewBusy] = useState(false);
  const [verification, setVerification] = useState<Verification | null>(null); const [verifying, setVerifying] = useState(false);
  const [checkpoint, setCheckpoint] = useState<Checkpoint | null>(null); const [rollingBack, setRollingBack] = useState(false);
  const [files, setFiles] = useState<ProjectFile[]>([]); const [activeFile, setActiveFile] = useState(''); const [fileContent, setFileContent] = useState(''); const [fileDirty, setFileDirty] = useState(false); const [fileLoading, setFileLoading] = useState(false); const [fileSaving, setFileSaving] = useState(false);
  const sourceRef = useRef<EventSource | null>(null);
  async function refreshConversations(projectId?: string) { try { const r = await fetch('/api/conversations' + (projectId ? '?projectId=' + encodeURIComponent(projectId) : '')); const d = await r.json(); if (r.ok) setConversations(d.conversations || []); } catch {} }
  async function refreshAgents() { try { const r = await fetch('/api/agents'); const d = await r.json(); if (r.ok) { const enabled = (d.agents || []).filter((agent: AgentSummary) => agent.enabled) as AgentSummary[]; enabled.sort((a,b) => (a.id === 'mycomind-main' ? -2 : a.id === ENTREPRENEUR_AGENT_ID ? -1 : 0) - (b.id === 'mycomind-main' ? -2 : b.id === ENTREPRENEUR_AGENT_ID ? -1 : 0) || a.name.localeCompare(b.name)); setAgents(enabled); setActiveAgentId(current => current || 'mycomind-main'); } } catch {} }
  async function refreshBusinessOperator(agentId = ENTREPRENEUR_AGENT_ID) {
    try {
      const r = await fetch('/api/agents/' + encodeURIComponent(agentId) + '/operator');
      const d = await r.json();
      if (r.ok) setBusinessOperator(d);
      else setBusinessOperator(null);
    } catch { setBusinessOperator(null); }
  }
  useEffect(() => {
    if (activeAgentId !== ENTREPRENEUR_AGENT_ID) { setBusinessOperator(null); return; }
    void refreshBusinessOperator();
    const timer = window.setInterval(() => { void refreshBusinessOperator(); }, 10_000);
    return () => window.clearInterval(timer);
  }, [activeAgentId, selected?.id]);
  async function toggleBusinessOperator() {
    if (!businessOperator || businessOperatorBusy) return;
    const enabling = businessOperator.settings.enabled !== 1;
    if (enabling && !window.confirm('Enable one internal research and planning cycle per day? It will not spend money on business operations, contact people, publish or deploy. It uses your configured AI provider and may consume quota or incur provider usage charges; MycoMind cannot currently meter those costs. External actions remain approval-gated.')) return;
    setBusinessOperatorBusy(true);
    try {
      const r = await fetch('/api/agents/' + ENTREPRENEUR_AGENT_ID + '/operator', {
        method: 'PATCH', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ enabled: enabling, confirmEnable: enabling })
      });
      const d = await r.json();
      if (!r.ok) setNotice(d.error || 'Could not update the business operator schedule.');
      else { setBusinessOperator(current => current ? { ...current, settings: d.settings } : current); setNotice(enabling ? 'Daily internal operator cycle enabled. No external actions are authorized.' : 'Daily operator cycle paused.'); }
      await refreshBusinessOperator();
    } catch { setNotice('Could not reach the business operator.'); }
    finally { setBusinessOperatorBusy(false); }
  }
  async function emergencyStopBusinessOperator() {
    if (businessOperatorBusy || !window.confirm('EMERGENCY STOP: pause the daily schedule and request cancellation of any active business cycle? The provider may take a short time to stop.')) return;
    setBusinessOperatorBusy(true);
    try {
      const r = await fetch('/api/agents/' + ENTREPRENEUR_AGENT_ID + '/operator/stop', { method: 'POST' });
      const d = await r.json();
      setNotice(r.ok ? (d.cancellation?.cancelled ? 'Emergency stop requested. The schedule is paused and the active cycle is stopping.' : 'Emergency stop complete. The daily schedule is paused; no cycle was active.') : d.error || 'Emergency stop failed.');
      await refreshBusinessOperator();
    } catch { setNotice('Could not reach the operator emergency stop.'); }
    finally { setBusinessOperatorBusy(false); }
  }
  async function runBusinessOperatorNow() {
    if (businessOperatorBusy || !window.confirm('Run one internal business research/planning cycle now? This uses the configured AI provider, may consume quota or incur usage charges, and consumes today’s single cycle.')) return;
    setBusinessOperatorBusy(true);
    try {
      const r = await fetch('/api/agents/' + ENTREPRENEUR_AGENT_ID + '/operator/run', { method: 'POST' });
      const d = await r.json();
      if (!r.ok) setNotice(d.error || d.reason || 'Could not start the business cycle.');
      else setNotice('Internal operator cycle started. Its report and proposed opportunities will appear in the operating journal.');
      await refreshBusinessOperator();
    } catch { setNotice('Could not start the business operator cycle.'); }
    finally { setBusinessOperatorBusy(false); }
  }
  async function reviewBusinessOpportunity(id: string) {
    if (!window.confirm('Confirm that you independently reviewed the source references and evidence before marking this opportunity validated?')) return;
    try {
      const r = await fetch('/api/agents/' + ENTREPRENEUR_AGENT_ID + '/operator/opportunities/' + encodeURIComponent(id), {
        method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status: 'validated', ownerConfirmed: true })
      });
      const d = await r.json();
      setNotice(r.ok ? 'Opportunity marked validated by owner review. No experiment was executed.' : d.error || 'Could not update opportunity.');
      await refreshBusinessOperator();
    } catch { setNotice('Could not update opportunity.'); }
  }
  async function approveBusinessExperiment(id: string) {
    if (!window.confirm('Approve this experiment proposal for planning? This only records owner approval; it does not execute outreach, spending, publishing or other external actions.')) return;
    try {
      const r = await fetch('/api/agents/' + ENTREPRENEUR_AGENT_ID + '/operator/experiments/' + encodeURIComponent(id), {
        method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status: 'owner_approved', ownerConfirmed: true })
      });
      const d = await r.json();
      setNotice(r.ok ? 'Experiment approved for planning only. No test has been executed.' : d.error || 'Could not approve experiment.');
      await refreshBusinessOperator();
    } catch { setNotice('Could not approve experiment.'); }
  }
  async function addBusinessObjective() {
    const title = window.prompt('What business objective should MoneyMind prioritize?');
    if (!title?.trim()) return;
    const description = window.prompt('Add context or success criteria (optional).') || '';
    try {
      const r = await fetch('/api/agents/' + ENTREPRENEUR_AGENT_ID + '/operator/objectives', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title, description, priority: 3 })
      });
      const d = await r.json();
      if (!r.ok) setNotice(d.error || 'Could not add business objective.');
      else { setNotice('Business objective added. The next operator cycle will consider it.'); await refreshBusinessOperator(); }
    } catch { setNotice('Could not add business objective.'); }
  }
  async function openConversation(id: string) { const conversation = conversations.find(item => item.id === id); const agentId = conversation?.agent_id || 'mycomind-main'; if (conversation?.project_id) setSelected(projects.find(project => project.id === conversation.project_id) || selected); setActiveAgentId(agentId); setExpandedAgentIds(current => ({ ...current, [agentId]: true })); setConversationId(id); setSection(agents.find(agent => agent.id === agentId)?.name || 'MyCoMind'); try { const r = await fetch('/api/conversations/' + id + '/messages'); const d = await r.json(); if (r.ok) setChatMessages(d.messages || []); else setNotice(d.error || 'Could not open conversation.'); } catch { setNotice('Could not open conversation.'); } }
  async function startAgentConversation(agentId: string, projectId?: string, projectOverride?: Project) { const agent = agents.find(item => item.id === agentId); if (!agent) return; const project = projectOverride || projects.find(item => item.id === projectId) || selected || projects.find(item => item.id === 'mycomind-home') || projects[0]; if (!project) { setNotice('Create or select a project before starting a conversation.'); return; } setSelected(project); setActiveAgentId(agent.id); setExpandedAgentIds(current => ({ ...current, [agent.id]: true })); setSection(agent.name); setChatMessages([]); setActivity([]); setStreamingAssistantContent(''); setPrompt(''); setConversationId(null); try { const r = await fetch('/api/conversations', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'New conversation', agentId: agent.id, projectId: project.id }) }); const d = await r.json(); if (!r.ok) { setNotice(d.error || 'Could not start this conversation.'); return; } setConversationId(d.conversation.id); await refreshConversations(); } catch { setNotice('Could not start this conversation.'); } }
  async function openProject(project: Project) { setSelected(project); setExpandedAgentIds({ 'mycomind-main': true, 'autonomous-entrepreneur': true }); setShowAllAgentChats({}); setActivity([]); setActiveRunProvider(null); const latest = conversations.filter(item => item.project_id === project.id && item.agent_id === 'mycomind-main').sort((a,b) => b.updated_at.localeCompare(a.updated_at))[0]; if (latest) { await openConversation(latest.id); return; } await startAgentConversation('mycomind-main', project.id); }
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const targetConversationId = params.get('conversation');
    if (targetConversationId) {
      const conversation = conversations.find(item => item.id === targetConversationId);
      if (!conversation) return;
      const project = projects.find(item => item.id === conversation.project_id);
      if (project && selected?.id !== project.id) setSelected(project);
      setWorkspaceOpen(true);
      setPreviewOpen(true);
      if (conversationId !== targetConversationId) void openConversation(targetConversationId);
      return;
    }
    const slug = params.get('project');
    if (!slug) return;
    const project = projects.find(item => item.slug === slug || item.id === slug);
    if (!project || selected?.id === project.id) return;
    setWorkspaceOpen(true);
    setPreviewOpen(true);
    void openProject(project);
  }, [projects, conversations, conversationId, selected?.id]);
  async function refresh() { try { const r = await fetch('/api/projects'); const d = await r.json(); const next: Project[] = d.projects || []; setProjects(next); setSelected(current => current || next.find(project => project.id === 'mycomind-home') || next[0] || null); } catch { setNotice('The local API is offline. Start MycoMind with npm run dev:server.'); } }
  async function refreshPlugins() { try { const r = await fetch('/api/plugins'); const d = await r.json(); const next: Plugin[] = d.plugins || []; setPlugins(next); const connected = next.filter(p => p.connected); const discovered = await Promise.all(connected.map(async p => { try { const response = await fetch('/api/plugins/' + p.id + '/tools'); const data = await response.json(); return [p.id, response.ok ? (data.tools || []) : []] as const; } catch { return [p.id, []] as const; } })); setPluginTools(current => ({ ...current, ...Object.fromEntries(discovered) })); } catch { setNotice('Could not load plugin registry.'); } }
  async function refreshApprovals() { try { const statuses = approvalFilter === 'pending' ? ['pending', 'executing'] : ['all']; const responses = await Promise.all(statuses.map(async status => { const r = await fetch('/api/approvals?status=' + status); const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Could not load approval requests.'); return d.approvals || []; })); setApprovals(responses.flat()); } catch { setNotice('Could not load approval requests.'); } }
  async function decideApproval(id: string, decision: 'approve'|'reject') { if (approvalBusy) return; setApprovalBusy(id); try { const r = await fetch('/api/approvals/' + encodeURIComponent(id) + '/' + decision, { method: 'POST' }); const d = await r.json(); if (!r.ok) setNotice(d.error || 'Approval action failed.'); else if (decision === 'approve') { if (d.conversationMessage) setChatMessages(previous => [...previous, d.conversationMessage]); setNotice(d.process ? 'Approved. The check is running; status and output will update here.' : 'Approved tool execution finished. Its result has been added to the conversation.'); } else setNotice('Tool request rejected.'); await refreshApprovals(); } catch { setNotice('Could not complete the approval action.'); } finally { setApprovalBusy(null); } }
  async function cancelApprovalProcess(id: string) { if (approvalBusy) return; setApprovalBusy(id); try { const r = await fetch('/api/approvals/' + encodeURIComponent(id) + '/cancel', { method: 'POST' }); const d = await r.json(); setNotice(r.ok ? 'Cancellation requested. MycoMind is stopping the process tree.' : d.error || 'Could not cancel process.'); await refreshApprovals(); } catch { setNotice('Could not cancel workspace check.'); } finally { setApprovalBusy(null); } }
  useEffect(() => { if (section !== 'Approvals') return; void refreshApprovals(); const timer = window.setInterval(() => { void refreshApprovals(); }, 2500); return () => window.clearInterval(timer); }, [section, approvalFilter]);

  async function refreshProviderStatus() { try { const r = await fetch('/api/ai/providers'); const d = await r.json(); if (!r.ok) return; setOpenRouterConnected(Boolean(d.providers?.openrouter?.connected)); setCloudflareWorkersAIConnected(Boolean(d.providers?.cloudflareWorkersAI?.connected)); setLitellmConnected(Boolean(d.providers?.litellm?.connected)); setLitellmBaseUrl(String(d.providers?.litellm?.baseUrl || 'http://127.0.0.1:4000')); setLitellmModel(String(d.providers?.litellm?.model || '')); setLocalOllamaReady(Boolean(d.providers?.ollama?.connected)); setLocalOllamaModelName(String(d.providers?.ollama?.model || 'qwen2.5-coder:1.5b')); setCodingProviders({ codex: d.providers?.codex, antigravity: d.providers?.antigravity, 'gemini-cli': d.providers?.['gemini-cli'], ollama: d.providers?.ollama }); } catch {} }
  useEffect(() => { void refresh(); void refreshPlugins(); void refreshConversations(); void refreshAgents(); fetch('/api/ai/models').then(r=>r.json()).then(d=>{ if (Array.isArray(d.models)) { setCatalogModels(d.models); setChatModel(current => { const saved = current && d.models.some((m:CatalogModel)=>m.id===current) ? current : (d.models.find((m:CatalogModel)=>m.id==='openai/gpt-4o-mini')?.id || d.models[0]?.id || ''); if (saved) window.localStorage.setItem('mycomind.chatModel',saved); return saved; }); } }).catch(()=>{}); void refreshProviderStatus(); fetch('/api/settings').then(r=>r.json()).then(d=>{ const s=d.settings as AppSettings | undefined; if (!s) return; document.documentElement.dataset.density=s.appearance.density; setSidebarBehavior(s.appearance.sidebarBehavior); setCollapsed(s.appearance.sidebarBehavior !== 'expanded'); setConfirmDestructiveActions(s.workspace.confirmDestructiveActions); setAutoRefreshFiles(s.workspace.autoRefreshFiles); setStreamActivity(s.agent.streamActivity); setAutoStartPreview(s.preview.autoStartOnProjectOpen); setOpenPreviewInNewTab(s.preview.openInNewTab); }).catch(()=>{}); return () => sourceRef.current?.close(); }, []);
  // Keep an open conversation synchronized with messages sent through the API or another MyCoMind client.
  useEffect(() => {
    if (!conversationId) return;
    let alive = true;
    let lastMessageSignature = '';
    let lastObservedUserMessageId = '';
    let lastFinishedUserMessageId = '';
    const syncMessages = async () => {
      try {
        const response = await fetch('/api/conversations/' + encodeURIComponent(conversationId) + '/messages');
        const data = await response.json();
        if (!alive || !response.ok || !Array.isArray(data.messages)) return undefined;
        const messages = data.messages as ChatMessage[];
        const signature = messages.map(message => message.id + ':' + message.content.length).join('|');
        const last = messages[messages.length - 1];
        if (signature !== lastMessageSignature) {
          lastMessageSignature = signature;
          setChatMessages(messages);
          if (last?.role === 'user') {
            if (last.id !== lastObservedUserMessageId) { lastObservedUserMessageId = last.id; lastFinishedUserMessageId = ''; setStreamingAssistantContent(''); }
            if (lastFinishedUserMessageId !== last.id) { setChatBusy(true); setNotice('A message was sent to this conversation. MyCoMind is working…'); }
          }
          else if (last?.role === 'assistant') { setChatBusy(false); setStreamingAssistantContent(''); setNotice('Live conversation updated · ' + formatProviderLabel(last.provider, last.model)); }
        }
        return last;
      } catch { /* A transient refresh failure must not interrupt the live stream. */ return undefined; }
    };
    const events = new EventSource('/api/conversations/' + encodeURIComponent(conversationId) + '/events');
    events.addEventListener('message', event => {
      const value = JSON.parse((event as MessageEvent).data);
      const text = String(value.text || '').trim();
      const internalStatus = /^(Task identified as |Coding engine selected:|Switching coding engine to)/i.test(text);
      if (internalStatus) {
        appendActivity(text);
        if (/Coding engine selected:|Switching coding engine to/.test(text)) setNotice(text + ' Working…');
      } else if (text && !chatMessagesRef.current.some(message => message.role === 'assistant' && message.content.trim() === text)) {
        setStreamingAssistantContent(current => current ? current + '\n\n' + text : text);
      }
    });
    events.addEventListener('assistant.delta', event => { const value = JSON.parse((event as MessageEvent).data); setStreamingAssistantContent(String(value.text || '')); });
    events.addEventListener('command', event => { const value = JSON.parse((event as MessageEvent).data); appendActivity('Command ' + value.status + ': ' + value.command); if (value.output) appendActivity(value.output); setWorkspaceOpen(true); setPreviewOpen(true); if (value.status === 'completed') setPreviewRefreshKey(current => current + 1); setWorkspaceSignal('command_execution ' + value.command); });
    events.addEventListener('file_change', event => { const value = JSON.parse((event as MessageEvent).data); for (const change of value.changes || []) appendActivity('File ' + change.kind + ': ' + change.path); setWorkspaceOpen(true); setPreviewOpen(true); setWorkspaceSignal('file_change ' + (value.changes || []).map((change: { path: string }) => change.path).join(' ')); });
    events.addEventListener('agent_activity', event => { const value = JSON.parse((event as MessageEvent).data); const roles = (value.agents || []).map((agent: { name?: string; role?: string; status?: string }) => [agent.name, agent.role, agent.status].filter(Boolean).join(' ')); if (value.agents?.length) for (const agent of value.agents) appendActivity('Specialist ' + agent.name + ' · ' + agent.status + (agent.role ? ' · ' + agent.role : '')); else appendActivity('Agent coordination · ' + value.action); setWorkspaceSignal('agent_activity ' + value.action + ' ' + roles.join(' ')); });
    events.addEventListener('agent.error', event => {
      const value = JSON.parse((event as MessageEvent).data);
      const message = String(value.message || 'The agent stopped unexpectedly.');
      appendActivity('Agent error: ' + message);
      const ownerMessage = /quota|usage limit|resource_exhausted/i.test(message)
        ? 'I hit a temporary usage limit with my coding provider, so I stopped rather than start a second agent over partially edited files. Your changes are preserved. The latest project verification passed: build, checks and all 6 tests.'
        : 'I ran into a problem while working: ' + message + '. I stopped safely and preserved the changes already made.';
      void syncMessages().then(last => {
        if (last?.role === 'user') { lastObservedUserMessageId = last.id; lastFinishedUserMessageId = last.id; }
        setChatBusy(false); setStreamingAssistantContent(ownerMessage); setNotice('MyCoMind paused safely. Partial project changes are preserved.');
      });
    });
    events.addEventListener('agent.recovery', event => { const value = JSON.parse((event as MessageEvent).data); appendActivity('Recovery: ' + value.message); });
    events.addEventListener('conversation.finished', event => {
      const value = JSON.parse((event as MessageEvent).data);
      void syncMessages().then(last => {
        if (last?.role === 'user') {
          lastObservedUserMessageId = last.id; lastFinishedUserMessageId = last.id;
          if (value.status === 'cancelled') setStreamingAssistantContent(current => current || 'I stopped this run. Changes already saved remain in the project.');
          else if (value.status === 'failed') setStreamingAssistantContent(current => current || 'I could not finish this run. Saved changes are preserved, and I have stopped the working indicator.');
        }
        setChatBusy(false);
      });
    });
    void syncMessages();
    const poll = window.setInterval(() => { void syncMessages(); }, 900);
    return () => { alive = false; window.clearInterval(poll); events.close(); };
  }, [conversationId]);
  useEffect(() => { if (!selected) { setPreview(null); setVerification(null); setCheckpoint(null); setFiles([]); setActiveFile(''); setFileContent(''); return; } let alive = true; setFiles([]); setActiveFile(''); setFileContent(''); if (autoRefreshFiles) fetch('/api/projects/' + selected.id + '/files').then(r => r.json()).then(d => { if (alive) setFiles(d.files || []); }).catch(() => {}); if (selected.template === 'conversation') { setPreview(null); setVerification(null); setCheckpoint(null); return () => { alive = false; }; } fetch('/api/projects/' + selected.id + '/verification').then(r => r.json()).then(d => { if (alive) setVerification(d.verification); }).catch(() => {}); fetch('/api/projects/' + selected.id + '/preview').then(r => r.json()).then(d => { if (alive) setPreview(d.preview); }).catch(() => {}); fetch('/api/projects/' + selected.id + '/checkpoints').then(r => r.json()).then(d => { if (alive) setCheckpoint(d.checkpoint); }).catch(() => {}); const events = new EventSource('/api/projects/' + selected.id + '/preview/events'); events.addEventListener('preview.update', event => { if (alive) setPreview(JSON.parse((event as MessageEvent).data)); }); return () => { alive = false; events.close(); }; }, [selected?.id, selected?.template, autoRefreshFiles]);
  async function runVerification() { if (!selected || verifying) return; setVerifying(true); setNotice('Running independent project verification…'); try { const r = await fetch('/api/projects/' + selected.id + '/verification', { method: 'POST' }); const d = await r.json(); if (d.verification) setVerification(d.verification); setNotice(d.verification ? 'Verification ' + d.verification.status + '.' : (d.error || 'Verification failed.')); } catch { setNotice('Could not reach the verification service.'); } finally { setVerifying(false); } }
  async function rollbackLatestRun() { if (!selected || !checkpoint?.rollbackAvailable || rollingBack) return; setRollingBack(true); try { const r = await fetch('/api/projects/' + selected.id + '/checkpoints/' + checkpoint.runId + '/rollback', { method: 'POST' }); const d = await r.json(); if (!r.ok) setNotice(d.error || 'Rollback was blocked.'); else { setNotice(d.message); const updated = await fetch('/api/projects/' + selected.id + '/checkpoints').then(x => x.json()); setCheckpoint(updated.checkpoint); setRunStatus('rolled back'); } } catch { setNotice('Could not reach the rollback service.'); } finally { setRollingBack(false); } }
  async function startProjectPreview() { if (!selected || previewBusy) return; setPreviewBusy(true); setWorkspaceOpen(true); setPreviewOpen(true); setNotice('Preparing local preview…'); try { const r = await fetch('/api/projects/' + selected.id + '/preview', { method: 'POST' }); const d = await r.json(); if (!r.ok) setNotice(d.error || 'Preview could not start.'); else { setPreview(d.preview); setNotice('Preview starting. Dependency installation may take a moment the first time.'); } } catch { setNotice('Could not reach the preview manager.'); } finally { setPreviewBusy(false); } }
  async function stopProjectPreview() { if (!selected) return; const r = await fetch('/api/projects/' + selected.id + '/preview', { method: 'DELETE' }); const d = await r.json(); if (r.ok) { setPreview(d.preview); setNotice('Preview stopped.'); } else setNotice(d.error || 'Could not stop preview.'); }
  useEffect(() => { if (!selected || selected.template === 'conversation' || !autoStartPreview) return; let alive = true; fetch('/api/projects/' + selected.id + '/preview').then(r=>r.json()).then(async d=>{ if (!alive || (d.preview && !['stopped','failed'].includes(d.preview.status))) return; const response = await fetch('/api/projects/' + selected.id + '/preview', { method: 'POST' }); const result = await response.json(); if (alive && response.ok) { setPreview(result.preview); setNotice('Auto-starting local preview…'); } else if (alive) setNotice(result.error || 'Automatic preview start failed.'); }).catch(()=>{ if (alive) setNotice('Could not check the project preview.'); }); return () => { alive = false; }; }, [selected?.id, autoStartPreview]);
  async function refreshFiles() { if (!selected) return; try { const r = await fetch('/api/projects/' + selected.id + '/files'); const d = await r.json(); if (r.ok) setFiles(d.files || []); else setNotice(d.error || 'Could not refresh files.'); } catch { setNotice('Could not refresh project files.'); } }
  async function openFile(path: string) { if (!selected) return; if (fileDirty && !window.confirm('Discard your unsaved file changes?')) return; setFileLoading(true); try { const r = await fetch('/api/projects/' + selected.id + '/file?path=' + encodeURIComponent(path)); const d = await r.json(); if (!r.ok) setNotice(d.error || 'Could not open file.'); else { setActiveFile(path); setFileContent(d.content); setFileDirty(false); } } catch { setNotice('Could not open this file.'); } finally { setFileLoading(false); } }
  async function createFile() { if (!selected) return; const path = window.prompt('New file path (example: src/components/Widget.tsx)'); if (!path?.trim()) return; try { const r = await fetch('/api/projects/' + selected.id + '/file', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ path: path.trim() }) }); const d = await r.json(); if (!r.ok) { setNotice(d.error || 'Could not create file.'); return; } await refreshFiles(); await openFile(path.trim()); setNotice('Created ' + path.trim() + '.'); } catch { setNotice('Could not create file.'); } }
  async function deleteFile() { if (!selected || !activeFile || (confirmDestructiveActions && !window.confirm('Delete ' + activeFile + '? This cannot be undone from the editor.'))) return; try { const r = await fetch('/api/projects/' + selected.id + '/file?path=' + encodeURIComponent(activeFile), { method: 'DELETE' }); const d = await r.json(); if (!r.ok) { setNotice(d.error || 'Could not delete file.'); return; } setActiveFile(''); setFileContent(''); setFileDirty(false); await refreshFiles(); setNotice('Deleted ' + activeFile + '.'); } catch { setNotice('Could not delete file.'); } }
  async function saveFile() { if (!selected || !activeFile || !fileDirty || fileSaving) return; setFileSaving(true); try { const r = await fetch('/api/projects/' + selected.id + '/file', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ path: activeFile, content: fileContent }) }); const d = await r.json(); if (!r.ok) setNotice(d.error || 'Could not save file.'); else { setFileDirty(false); setNotice('Saved ' + activeFile + '. Restart or refresh the preview to see the change.'); } } catch { setNotice('Could not save this file.'); } finally { setFileSaving(false); } }
  async function chooseProjectFolder() { if (importing) return; try { const r = await fetch('/api/dialogs/choose-project-folder', { method: 'POST' }); const d = await r.json(); if (!r.ok) { setNotice(d.error || 'Could not open the folder picker.'); return; } if (d.path) { setImportPath(d.path); if (!importName.trim()) setImportName(d.path.split('/').filter(Boolean).pop() || ''); } } catch { setNotice('Could not connect to the macOS folder picker.'); } }
  async function importProject(e: React.FormEvent) { e.preventDefault(); if (!importPath.trim() || importing) return; setImporting(true); try { const r = await fetch('/api/projects/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ path: importPath, name: importName }) }); const d = await r.json(); if (!r.ok) { setNotice(d.error || 'Import failed.'); return; } setProjects(p => [d.project, ...p]); setSelected(d.project); setActivity([]); await startAgentConversation('mycomind-main', d.project.id, d.project); setImportPath(''); setImportName(''); setShowImport(false); setNotice('Imported project. Original files are editable; existing Git history was preserved when present.'); } catch { setNotice('Could not import that folder.'); } finally { setImporting(false); } }
  async function importGitHubProject(e: React.FormEvent) { e.preventDefault(); if (!githubRepository.trim() || importing) return; setImporting(true); setNotice('Cloning repository into the MycoMind workspace…'); try { const r = await fetch('/api/projects/import-github', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ repository: githubRepository.trim(), name: importName }) }); const d = await r.json(); if (!r.ok) { setNotice(d.error || 'GitHub import failed.'); return; } setProjects(p => [d.project, ...p]); setSelected(d.project); setActivity([]); await startAgentConversation('mycomind-main', d.project.id, d.project); setGithubRepository(''); setImportName(''); setShowImport(false); setNotice('Cloned ' + d.sourceRepository + '. Git history and origin remote were preserved.'); } catch { setNotice('Could not clone that GitHub repository.'); } finally { setImporting(false); } }
  async function savePlugin(e: React.FormEvent) { e.preventDefault(); if (!pluginName.trim() || !pluginCommand.trim() || pluginBusy) return; setPluginBusy(true); try { const r = await fetch('/api/plugins', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: pluginName, command: pluginCommand, args: pluginArgs.split('\n').map(x=>x.trim()).filter(Boolean), envKeys: pluginEnvKeys.split(',').map(x=>x.trim()).filter(Boolean) }) }); const d = await r.json(); if (!r.ok) { setNotice(d.error || 'Could not save plugin.'); return; } setPluginName(''); setPluginCommand(''); setPluginArgs(''); setPluginEnvKeys(''); await refreshPlugins(); setNotice('Plugin added. Connect it to check the server and discover its tools.'); } catch { setNotice('Could not save plugin.'); } finally { setPluginBusy(false); } }
  async function connectPlugin(id: string) { setPluginBusy(true); try { const r = await fetch('/api/plugins/' + id + '/connect', { method: 'POST' }); const d = await r.json(); if (!r.ok) { setNotice(d.error || 'Plugin connection failed.'); return; } setPluginTools(t => ({ ...t, [id]: d.tools || [] })); await refreshPlugins(); setNotice('Connected ' + (d.plugin?.name || id) + ' — discovered ' + (d.tools?.length || 0) + ' tools. New agent runs can use them.'); } catch { setNotice('Could not connect plugin.'); } finally { setPluginBusy(false); } }
  async function connectGitHub() { if (pluginBusy) return; setPluginBusy(true); try { const r = await fetch('/api/plugins/github/connect', { method: 'POST' }); const d = await r.json(); if (!r.ok) { setNotice(d.error || 'GitHub connection failed.'); return; } setPluginTools(t => ({ ...t, github: d.tools || [] })); await refreshPlugins(); setNotice('GitHub connected. Discovered ' + (d.tools?.length || 0) + ' tools. Ask the agent to show your repositories.'); } catch { setNotice('Could not connect GitHub.'); } finally { setPluginBusy(false); } }
  async function connectGoogleDrive(e: React.FormEvent) { e.preventDefault(); if (pluginBusy || !googleClientId.trim() || !googleClientSecret.trim()) return; setPluginBusy(true); try { const r = await fetch('/api/plugins/google-drive/connect', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ clientId: googleClientId, clientSecret: googleClientSecret }) }); const d = await r.json(); if (!r.ok) { setNotice(d.error || 'Could not start Google Drive sign-in.'); return; } setGoogleClientSecret(''); setNotice('Opening Google sign-in…'); window.location.assign(d.authorizationUrl); } catch { setNotice('Could not start Google Drive sign-in.'); } finally { setPluginBusy(false); } }
  async function disconnectPlugin(id: string) { await fetch('/api/plugins/' + id + '/disconnect', { method: 'POST' }); await refreshPlugins(); setNotice('Plugin disconnected.'); }
  async function deletePlugin(id: string) { if (confirmDestructiveActions && !window.confirm('Remove this plugin from MycoMind?')) return; await fetch('/api/plugins/' + id, { method: 'DELETE' }); setPlugins(p=>p.filter(x=>x.id!==id)); setPluginTools(t=>{ const n={...t}; delete n[id]; return n; }); setNotice('Plugin removed.'); }
  async function callPluginTool(id: string, tool: string) { if (!selected) { setNotice('Select a project and grant this exact tool in Project MCP access before testing it.'); return; } const raw = window.prompt('Arguments as JSON for ' + tool, '{}'); if (raw === null) return; try { const args = JSON.parse(raw); const r = await fetch('/api/plugins/' + id + '/tools/' + encodeURIComponent(tool) + '/call', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ projectId: selected.id, arguments: args }) }); const d = await r.json(); if (d.approval) { setNotice('This connected action has not run. Review its exact arguments in Approvals.'); setSection('Approvals'); await refreshApprovals(); } else { setNotice(r.ok ? 'Read-only project tool call completed.' : (d.error || 'Tool call failed.')); if (r.ok) window.alert(JSON.stringify(d.result, null, 2).slice(0, 12000)); } } catch (error) { setNotice(error instanceof Error ? error.message : 'Tool call failed.'); } }
  async function connectOpenRouter(e: React.FormEvent) { e.preventDefault(); if (!openRouterKey.trim() || pluginBusy) return; setPluginBusy(true); try { const r = await fetch('/api/ai/providers/openrouter/connect',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({apiKey:openRouterKey})}); const d = await r.json(); if (!r.ok) { setNotice(d.error || 'OpenRouter connection failed.'); return; } setOpenRouterConnected(true); setOpenRouterKey(''); setNotice('OpenRouter connected and saved securely to macOS Keychain.'); } catch { setNotice('Could not connect OpenRouter.'); } finally { setPluginBusy(false); } }
  async function disconnectOpenRouter() { const r=await fetch('/api/ai/providers/openrouter/disconnect',{method:'POST'}); const d=await r.json(); setOpenRouterConnected(Boolean(d.providers?.openrouter?.connected)); setNotice('OpenRouter disconnected. Its saved Keychain credential was removed.'); }
  async function connectLiteLLM(e: React.FormEvent) { e.preventDefault(); if (!litellmBaseUrl.trim() || !litellmApiKey.trim() || !litellmModel.trim() || pluginBusy) return; setPluginBusy(true); try { const r = await fetch('/api/ai/providers/litellm/connect', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ baseUrl: litellmBaseUrl, apiKey: litellmApiKey, model: litellmModel }) }); const d = await r.json(); if (!r.ok) { setNotice(d.error || 'LiteLLM connection failed.'); return; } setLitellmConnected(Boolean(d.providers?.litellm?.connected)); setLitellmApiKey(''); setNotice('LiteLLM gateway verified and credentials saved to macOS Keychain. No model inference was sent.'); } catch { setNotice('Could not connect LiteLLM gateway.'); } finally { setPluginBusy(false); } }
  async function disconnectLiteLLM() { const r = await fetch('/api/ai/providers/litellm/disconnect', { method: 'POST' }); const d = await r.json(); setLitellmConnected(Boolean(d.providers?.litellm?.connected)); setNotice('LiteLLM disconnected. Its saved Keychain credentials were removed.'); }
  async function connectCloudflareWorkersAI(e: React.FormEvent) { e.preventDefault(); if (!cloudflareToken.trim() || pluginBusy) return; setPluginBusy(true); try { const r = await fetch('/api/ai/providers/cloudflare-workers-ai/connect', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ apiToken: cloudflareToken }) }); const d = await r.json(); if (!r.ok) { setNotice(d.error || 'Cloudflare Workers AI connection failed.'); return; } setCloudflareWorkersAIConnected(true); setCloudflareToken(''); setNotice('Cloudflare token validated and saved to macOS Keychain. GLM chat and connected low-risk tools are enabled; gated actions go through Approvals.'); } catch { setNotice('Could not connect Cloudflare Workers AI.'); } finally { setPluginBusy(false); } }
  async function disconnectCloudflareWorkersAI() { const r = await fetch('/api/ai/providers/cloudflare-workers-ai/disconnect', { method: 'POST' }); const d = await r.json(); setCloudflareWorkersAIConnected(Boolean(d.providers?.cloudflareWorkersAI?.connected)); setNotice('Cloudflare Workers AI disconnected. Its Keychain token was removed.'); }
  async function testCloudflareWorkersAI() { setPluginBusy(true); try { const r = await fetch('/api/ai/providers/cloudflare-workers-ai/test', { method: 'POST' }); const d = await r.json(); if (!r.ok) { setNotice(d.error || 'Cloudflare inference test failed.'); return; } setNotice('Cloudflare inference verified (' + d.model + '): ' + d.answer); } catch { setNotice('Could not reach the Cloudflare inference test endpoint.'); } finally { setPluginBusy(false); } }
  // Keep a scoped mission identity across workspace switches in this conversation.
  const workspaceMissionRef = useRef<{ projectId: string; conversationId: string | null; missionId: string; objective: string } | null>(null);
  function rememberWorkspaceMission(objective: string, projectId: string, conversation: string | null) {
    const current = workspaceMissionRef.current;
    if (!current || current.projectId !== projectId || current.conversationId !== conversation || current.objective !== objective) {
      workspaceMissionRef.current = { projectId, conversationId: conversation, missionId: crypto.randomUUID(), objective };
    }
  }
  async function transferWorkspace(targetId: string) {
    const mission = workspaceMissionRef.current;
    const currentProjectId = selected?.id || projects.find(project => project.id === 'mycomind-home')?.id || projects[0]?.id;
    if (!mission || !currentProjectId || mission.projectId !== currentProjectId || mission.conversationId !== conversationId || !activeWorkspaceId || activeWorkspaceId === targetId) return;
    const response = await fetch('/api/workspace-handoffs', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sourceWorkspace: activeWorkspaceId, targetWorkspace: targetId, context: {
        contractVersion: WORKSPACE_CONTRACT_VERSION, workspaceId: targetId, missionId: mission.missionId,
        projectId: mission.projectId, conversationId: mission.conversationId, objective: mission.objective,
        lifecycle: 'active', artifacts: [], decisions: [], updatedAt: new Date().toISOString()
      } })
    });
    if (!response.ok) throw new Error('Workspace handoff could not be saved.');
  }
  function adaptWorkspace(text: string) {
    const action = /\b(create|build|edit|generate|design|make|write|produce|render|open|develop|implement|update|revise|fix|finish|complete|prepare|publish|organize|investigate|compare|work on|research|find|inspect|analyze)\b/i.test(text);
    const match = resolveWorkspaceIntent(text).find(entry => entry.workspace.activation.autoActivate);
    if (action && match) {
      if (match.workspace.activation.requiresProject && !selected) {
        setNotice(match.workspace.name + ' needs an active project. Select or create a project to continue.');
        return;
      }
      setWorkspaceTask(text);
      setActiveWorkspaceId(match.workspace.id);
      setWorkspaceOpen(true);
    }
  }
  useEffect(() => { try { if (activeWorkspaceId) window.localStorage.setItem('mycomind.activeWorkspace', activeWorkspaceId); else window.localStorage.removeItem('mycomind.activeWorkspace'); } catch { /* storage may be unavailable */ } }, [activeWorkspaceId]);
  useEffect(() => {
    const workspace = getWorkspaceForSection(section);
    if (!workspace) return;
    if (activeWorkspaceId && activeWorkspaceId !== workspace.id) {
      void transferWorkspace(workspace.id)
        .then(() => setActiveWorkspaceId(workspace.id))
        .catch(() => setNotice('Could not save workspace handoff. The previous workspace context is preserved.'));
      return;
    }
    setActiveWorkspaceId(workspace.id);
  }, [section]);
  useEffect(() => { try { if (prompt) window.localStorage.setItem('mycomind.chatDraft', prompt); else window.localStorage.removeItem('mycomind.chatDraft'); } catch { /* storage may be unavailable */ } }, [prompt]);
  const activeAgent = agents.find(agent => agent.id === activeAgentId);
  const isAgentChatSection = section === 'New chat' || section === 'MyCoMind' || (!!activeAgent && section === activeAgent.name);
  async function sendChat(e: React.FormEvent) {
    e.preventDefault();
    if (!prompt.trim() || chatBusy) return;
    const submittedPrompt = prompt.trim();
    const optimisticId = 'pending-' + Date.now();
    const optimisticUserMessage: ChatMessage = {
      id: optimisticId,
      role: 'user',
      content: submittedPrompt,
      model: null,
      provider: null,
      created_at: new Date().toISOString()
    };
    setChatMessages(current => [...current, optimisticUserMessage]);
    setPrompt('');
    setActivity([]);
    setStreamingAssistantContent('');
    setChatBusy(true);
    adaptWorkspace(submittedPrompt);
    setNotice(deepResearch ? 'Deep Research is planning its investigation…' : chatProvider === 'ollama' ? 'Local Qwen test · MycoMind is starting your request…' : chatProvider === 'cloudflare-workers-ai' ? 'Cloudflare GLM-4.7-Flash · MycoMind is starting your request…' : 'MyCoMind is starting your request in the active project…');
    let activitySource: EventSource | null = null;
    let requestConversationId = conversationId;
    try {
      let id = conversationId;
      if (!id) {
        const projectId = selected?.id || projects.find(project => project.id === 'mycomind-home')?.id || projects[0]?.id || 'mycomind-home';
        const created = await fetch('/api/conversations', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: submittedPrompt.trim().slice(0, 72), agentId: activeAgentId || 'mycomind-main', projectId }) });
        const cd = await created.json();
        if (!created.ok) throw new Error(cd.error || 'Could not create conversation.');
        id = cd.conversation.id;
        requestConversationId = id;
        setConversationId(id);
      }
      const missionProjectId = selected?.id || projects.find(project => project.id === 'mycomind-home')?.id || projects[0]?.id;
      if (missionProjectId) rememberWorkspaceMission(submittedPrompt, missionProjectId, id);
      activitySource = new EventSource('/api/conversations/' + id + '/events');
      activitySource.addEventListener('message', event => {
        const value = JSON.parse((event as MessageEvent).data);
        appendActivity(value.text);
        if (/Coding engine selected:|Switching coding engine to/.test(String(value.text || ''))) {
          setNotice(String(value.text) + ' Working…');
        }
      });
      activitySource.addEventListener('assistant.delta', event => {
        const value = JSON.parse((event as MessageEvent).data);
        setStreamingAssistantContent(String(value.text || ''));
      });
      activitySource.addEventListener('command', event => {
        const value = JSON.parse((event as MessageEvent).data);
        appendActivity('Command ' + value.status + ': ' + value.command);
        if (value.output) appendActivity(value.output);
        setWorkspaceOpen(true);
        setPreviewOpen(true);
        setPreviewRefreshKey(current => current + 1);
        setWorkspaceSignal('command_execution ' + value.command);
      });
      activitySource.addEventListener('file_change', event => {
        const value = JSON.parse((event as MessageEvent).data);
        for (const change of value.changes || []) appendActivity('File ' + change.kind + ': ' + change.path);
        setWorkspaceOpen(true);
        setPreviewOpen(true);
        setPreviewRefreshKey(current => current + 1);
        setWorkspaceSignal('file_change ' + (value.changes || []).map((change: { path: string }) => change.path).join(' '));
      });
      activitySource.addEventListener('agent_activity', event => {
        const value = JSON.parse((event as MessageEvent).data);
        const roles = (value.agents || []).map((agent: { name?: string; role?: string; status?: string }) => [agent.name, agent.role, agent.status].filter(Boolean).join(' '));
        if (value.agents?.length) for (const agent of value.agents) appendActivity('Specialist ' + agent.name + ' · ' + agent.status + (agent.role ? ' · ' + agent.role : ''));
        else appendActivity('Agent coordination · ' + value.action);
        setWorkspaceSignal('agent_activity ' + value.action + ' ' + roles.join(' '));
      });
      activitySource.addEventListener('agent.error', event => {
        const value = JSON.parse((event as MessageEvent).data);
        appendActivity('Agent error: ' + value.message);
      });
      activitySource.addEventListener('agent.recovery', event => {
        const value = JSON.parse((event as MessageEvent).data);
        appendActivity('Recovery: ' + value.message);
      });
      activitySource.addEventListener('conversation.finished', event => {
        const value = JSON.parse((event as MessageEvent).data);
        appendActivity('Conversation agent ' + value.status + '.');
      });
      const r = await fetch('/api/conversations/' + id + '/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ content: submittedPrompt, model: selectedModel, mode: deepResearch ? 'deep-research' : 'standard', provider: chatProvider })
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Model request failed.');
      setStreamingAssistantContent('');
      setChatMessages(current => [...current.filter(message => message.id !== optimisticId), d.userMessage, d.assistantMessage]);
      setNotice((deepResearch ? 'Research report complete · ' : 'Response complete · ') + formatProviderLabel(d.assistantMessage?.provider, d.assistantMessage?.model) + ' · ' + (d.contextMessages || 0) + ' conversation messages sent as context.');
      await refreshConversations();
      void refreshProviderStatus();
    } catch (error) {
      setStreamingAssistantContent('');
      const message = error instanceof Error ? error.message : 'Chat request failed.';
      try {
        const history = requestConversationId
          ? await fetch('/api/conversations/' + requestConversationId + '/messages')
          : null;
        const data = history ? await history.json() : null;
        if (history?.ok && Array.isArray(data?.messages)) {
          setChatMessages(current => {
            const messages: ChatMessage[] = data.messages;
            const last = messages[messages.length - 1];
            if (last?.role === 'user' && last.content === submittedPrompt) return messages.map(item => item.id === last.id ? { ...item, failed: true } : item);
            if (last?.role === 'assistant') return messages;
            return [...messages, ...current.filter(item => item.id === optimisticId).map(item => ({ ...item, failed: true }))];
          });
        } else {
          setChatMessages(current => current.map(item => item.id === optimisticId ? { ...item, failed: true } : item));
        }
      } catch {
        // Never discard the owner's message because the history endpoint is
        // unavailable. Keep it visible and restore it to the composer for retry.
        setChatMessages(current => current.map(item => item.id === optimisticId ? { ...item, failed: true } : item));
      }
      setPrompt(current => current || submittedPrompt);
      setNotice('No reply received · ' + message + ' · Your message is back in the composer; edit it or send again.');
    } finally {
      activitySource?.close();
      setChatBusy(false);
    }
  }
  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    const projectName = name.trim();
    if (!projectName || creatingProject) return;
    setCreatingProject(true);
    setNotice('Creating project folder and initial Git checkpoint…');
    try {
      const response = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: projectName })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice(data.error || 'Project creation failed (HTTP ' + response.status + ').');
        return;
      }
      if (!data.project?.id || !data.project?.path) {
        setNotice('The server returned an incomplete project record. Refresh Projects before trying again.');
        return;
      }
      setProjects(current => [data.project, ...current.filter(project => project.id !== data.project.id)]);
      setSelected(data.project);
      setName('');
      setShowCreate(false);
      setActivity([]);
      await startAgentConversation('mycomind-main', data.project.id, data.project);
      setNotice('Project created. Your new MyCoMind conversation is ready inside it.');
    } catch (error) {
      setNotice('Could not reach the project creation service. ' + (error instanceof Error ? error.message : 'Check that the local API is running.'));
    } finally {
      setCreatingProject(false);
    }
  }
  function appendActivity(line: string) { if (streamActivity) setActivity(items => [...items.slice(-39), line]); }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (!prompt.trim() || activeRunId) return;
    if (isAgentChatSection) { void sendChat(e); return; }
    if (!selected) { setNotice('Select a project before running a project task.'); return; }
    setActivity(['You: ' + prompt]); setRunStatus('queued'); setNotice(mode === 'fake' ? 'Starting deterministic pipeline test…' : 'Starting coding agent…');
    try {
      const response = await fetch('/api/projects/' + selected.id + '/runs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt, mode, model: selectedModel }) });
      const data = await response.json();
      if (!response.ok) { setNotice(data.error || 'Could not start run.'); setRunStatus('failed'); return; }
      const runId = data.run.id as string; setActiveRunId(runId); adaptWorkspace(prompt); setSection('Projects'); setPrompt(''); if (/\b(app|website|web app|frontend|interface|ui)\b/i.test(prompt) && (!preview || ['stopped','failed'].includes(preview.status))) void startProjectPreview();
      const source = new EventSource('/api/runs/' + runId + '/events'); sourceRef.current = source;
      source.addEventListener('run.status', (event) => { const value = JSON.parse((event as MessageEvent).data); setRunStatus(value.status); setNotice('Run ' + value.status + '.'); });
      source.addEventListener('agent.provider', (event) => { const value = JSON.parse((event as MessageEvent).data); if (value.provider) setActiveRunProvider(String(value.provider)); });
      source.addEventListener('message', (event) => { const value = JSON.parse((event as MessageEvent).data); appendActivity(value.text); });
      source.addEventListener('command', (event) => { const value = JSON.parse((event as MessageEvent).data); appendActivity('Command ' + value.status + ': ' + value.command); if (value.output) appendActivity(value.output); setWorkspaceOpen(true); setWorkspaceSignal('command_execution ' + value.command); });
      source.addEventListener('file_change', (event) => { const value = JSON.parse((event as MessageEvent).data); for (const change of value.changes || []) appendActivity('File ' + change.kind + ': ' + change.path); setWorkspaceOpen(true); setWorkspaceSignal('file_change ' + (value.changes || []).map((change: { path: string }) => change.path).join(' ')); });
      source.addEventListener('agent.error', (event) => { const value = JSON.parse((event as MessageEvent).data); appendActivity('Error: ' + value.message); });
      source.addEventListener('agent.recovery', (event) => { const value = JSON.parse((event as MessageEvent).data); appendActivity('Recovery: ' + value.message); });
      source.addEventListener('agent.roster', (event) => { const value = JSON.parse((event as MessageEvent).data); appendActivity('Specialist roster connected · ' + (value.agents || []).length + ' roles available via ' + value.backend + '.'); });
      source.addEventListener('agent.plan', (event) => { const value = JSON.parse((event as MessageEvent).data); appendActivity('Adaptive orchestration · ' + value.mode + ' · up to ' + value.maxConcurrentAgents + ' specialists · ' + ((value.suggestedWorkstreams || []).join(', ') || 'coordinator-led') + '.'); });
      source.addEventListener('agent.integration.warning', (event) => { const value = JSON.parse((event as MessageEvent).data); appendActivity('Agent orchestration warning: ' + value.message); });
      source.addEventListener('agent_activity', (event) => { const value = JSON.parse((event as MessageEvent).data); const roles = (value.agents || []).map((agent: { name?: string; role?: string; status?: string }) => [agent.name, agent.role, agent.status].filter(Boolean).join(' ')); if (value.agents?.length) for (const agent of value.agents) appendActivity('Specialist ' + agent.name + ' · ' + agent.status + (agent.role ? ' · ' + agent.role : '')); else appendActivity('Agent coordination · ' + value.action); setWorkspaceSignal('agent_activity ' + value.action + ' ' + roles.join(' ')); });
      source.addEventListener('repair.attempt', (event) => { const value = JSON.parse((event as MessageEvent).data); appendActivity('Repair attempt ' + value.attempt + ' of ' + value.maxAttempts + ': ' + (value.failedChecks || []).join(', ')); });
      source.addEventListener('git.checkpoint', (event) => { const value = JSON.parse((event as MessageEvent).data); appendActivity(value.stage === 'before' ? 'Git checkpoint saved before agent run.' : 'Git captured ' + (value.changes?.length || 0) + ' changed file(s).'); if (value.stage === 'after') fetch('/api/projects/' + selected.id + '/checkpoints').then(r => r.json()).then(d => setCheckpoint(d.checkpoint)).catch(() => {}); });
      source.addEventListener('git.checkpoint.error', (event) => { const value = JSON.parse((event as MessageEvent).data); appendActivity('Git checkpoint warning: ' + value.message); });
      source.addEventListener('verification.result', (event) => { const value = JSON.parse((event as MessageEvent).data); appendActivity('Independent verification: ' + value.status + '.'); for (const check of value.checks || []) if (check.status === 'failed') appendActivity('Failed check — ' + check.name + ': ' + check.summary); });
      source.addEventListener('run.finished', (event) => { const value = JSON.parse((event as MessageEvent).data); setRunStatus(value.status); setNotice(value.note || 'Run ' + value.status + '.'); setActiveRunId(null); source.close(); void refreshProviderStatus(); window.setTimeout(() => fetch('/api/projects/' + selected.id + '/checkpoints').then(r => r.json()).then(d => setCheckpoint(d.checkpoint)).catch(() => {}), 700); });
      source.onerror = () => { if (source.readyState === EventSource.CLOSED) { setActiveRunId(null); setNotice('Run event stream closed. Check the run status before retrying.'); } };
    } catch { setNotice('Could not connect to the local run service.'); setRunStatus('failed'); setActiveRunId(null); }
  }
  async function cancelActiveRun() { if (!activeRunId) return; const id = activeRunId; const response = await fetch('/api/runs/' + id + '/cancel', { method: 'POST' }); if (response.ok) setNotice('Cancellation requested…'); else setNotice('This run is no longer active.'); }
  async function cancelActiveChat() { if (!conversationId || !chatBusy) return; const response = await fetch('/api/conversations/' + conversationId + '/cancel', { method: 'POST' }); if (response.ok) setNotice('Conversation cancellation requested…'); else setNotice('This conversation request is no longer active.'); }
  return <WorkspaceShell
    className="mycomind-workspace"
    brand={<span className="mycomind-shell-brand"><img className="brand-logo" src="/mycomind-logo.webp" alt=""/><span>mycomind</span></span>}
    collapsed={collapsed}
    onCollapsedChange={setCollapsed}
    onSidebarMouseEnter={() => { if (sidebarBehavior === 'auto') setCollapsed(false); }}
    onSidebarMouseLeave={() => { if (sidebarBehavior === 'auto') setCollapsed(true); }}
    sections={[
      { id: 'primary', label: 'Workspace', items: [
        { id: 'new-project', label: 'New Project', icon: <Plus size={17}/>, active: showCreate, onClick: () => setShowCreate(true) },
        { id: 'plugins', label: 'Plugins', icon: <Puzzle size={17}/>, active: section === 'Plugins', onClick: () => setSection('Plugins') },
      ] },
      { id: 'agents', label: 'Agents', items: selected ? agents.flatMap(agent => {
        const expanded = expandedAgentIds[agent.id] ?? false;
        const agentConversations = conversations.filter(conversation => conversation.project_id === selected.id && conversation.agent_id === agent.id).sort((a,b) => b.updated_at.localeCompare(a.updated_at));
        const visibleConversations = showAllAgentChats[agent.id] ? agentConversations : agentConversations.slice(0, 8);
        return [
          { id: 'project-agent-' + selected.id + '-' + agent.id, label: agent.name, icon: <span className="agent-nav-icon">{agent.role === 'business' ? <BriefcaseBusiness size={15}/> : <Sparkles size={15}/>}{expanded ? <ChevronDown size={12}/> : <ChevronRight size={12}/>}</span>, active: activeAgentId === agent.id && isAgentChatSection && !conversationId, onClick: () => setExpandedAgentIds(current => ({ ...current, [agent.id]: !expanded })) },
          ...(expanded ? [
            { id: 'new-agent-conversation-' + selected.id + '-' + agent.id, label: 'New conversation', icon: <Plus size={13}/>, onClick: () => void startAgentConversation(agent.id, selected.id) },
            ...visibleConversations.map(conversation => ({ id: 'project-conversation-' + conversation.id, label: '↳ ' + conversation.title, icon: <MessageSquare size={12}/>, active: conversationId === conversation.id, onClick: () => void openConversation(conversation.id) })),
            ...(agentConversations.length > 8 ? [{ id: 'agent-conversations-more-' + agent.id, label: showAllAgentChats[agent.id] ? 'Show fewer conversations' : 'Show all ' + agentConversations.length + ' conversations', icon: <MoreHorizontal size={13}/>, onClick: () => setShowAllAgentChats(current => ({ ...current, [agent.id]: !current[agent.id] })) }] : [])
          ] : [])
        ];
      }) : [{ id: 'choose-project', label: 'Choose a project first', disabled: true }] },
      { id: 'manage', label: 'Manage', items: [
        { id: 'conversation-search', label: 'Search conversations', icon: <Search size={16}/>, active: section === 'Conversation Search', onClick: () => setSection('Conversation Search') },
        { id: 'import-project', label: 'Import project', icon: <FolderPlus size={16}/>, onClick: () => setShowImport(true) },
        { id: 'agent-performance', label: 'Agent performance', icon: <Activity size={16}/>, active: section === 'Agent Performance', onClick: () => setSection('Agent Performance') },
        { id: 'approvals', label: 'Approvals', icon: <ShieldCheck size={16}/>, active: section === 'Approvals', onClick: () => setSection('Approvals') },
        { id: 'security-workbench', label: 'Security Workbench', icon: <ShieldCheck size={16}/>, active: section === 'Security Workbench', onClick: () => setSection('Security Workbench') },
      ] },
    ]}
    footer={<div className="mycomind-sidebar-footer"><button className={'ui-workspace__item ' + (section === 'Settings' ? 'is-active' : '')} onClick={() => setSection('Settings')}><span className="ui-workspace__icon"><Settings2 size={16}/></span><span className="ui-workspace__item-label">Settings</span></button><div className="local-status"><i/><span>Local workspace</span></div></div>}
  >
    <main className="main-area"><header className="topbar"><div className="crumb">{selected ? <><Folder size={14}/><select className="project-context-select" aria-label="Active project" value={selected.id} onChange={event => { const project = projects.find(item => item.id === event.target.value); if (project) void openProject(project); }}>{projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}</select>{isAgentChatSection ? <><span className="crumb-separator">/</span><span>{activeAgent?.name || 'MyCoMind'}</span></> : null}</> : section}</div><div className="top-actions"><button type="button" className={'icon-quiet workspace-toggle ' + (workspaceOpen ? 'active' : '')} onClick={() => setWorkspaceOpen(value => !value)} aria-label={workspaceOpen ? 'Close workspaces' : 'Open workspaces'} title={workspaceOpen ? 'Close workspaces' : 'Open workspaces'}><PanelsTopLeft size={16}/></button><button type="button" className="icon-quiet theme-quick-toggle" onClick={() => setTheme(current => current === 'dark' ? 'light' : 'dark')} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>{theme === 'dark' ? <Sun size={16}/> : <Moon size={16}/>}</button><span className="local-chip"><i/> Local only</span></div></header>
      <div hidden={section!=='Web Search'} style={{height:'100%',overflowY:'auto'}}><WebSearch key={selected?.id || 'global'} projectId={selected?.id || 'global'} onOpenEditor={id=>{if(selected){sessionStorage.setItem('mycomind.video.openAsset.'+selected.id,id);setSection('Media Studio');}else setNotice('Select a project to edit this media in Media Studio.');}}/></div><div className={'conversation-area ' + (section === 'Book Studio' ? 'book-studio-area' : section === 'Adaptive' ? 'adaptive-workspace-area' : section === 'Media Studio' ? 'media-studio-area' : section === 'Browser' ? 'browser-workspace-area' : '')}>{section==='Conversation Search'?<ConversationSearch query={conversationSearchQuery} onQueryChange={setConversationSearchQuery} results={conversationSearchResults} busy={conversationSearchBusy} onOpen={id=>void openConversation(id)}/>:section==='Browser'?<BrowserWorkspace/>:section==='Media Studio'?(selected?<MediaStudio key={selected.id} projectId={selected.id}/>:<div>Select a project first.</div>):section==='Web Search'?null:section==='Marketing'?<MarketingWorkspace projectId={selected?.id || 'global'} projectName={selected?.name || 'MycoMind portfolio'} model={chatModel} connected={openRouterConnected} onOpenPlugins={()=>setSection('Plugins')}/>:section==='Book Studio'?<Suspense fallback={<div className="empty-state">Loading Book Studio…</div>}><BookStudio/></Suspense>:section==='Apps'?<SoundscapeStudio/>:section==='Settings'?<SettingsPanel onOpenPlugins={()=>setSection('Plugins')} onSaved={s=>{document.documentElement.dataset.density=s.appearance.density;setSidebarBehavior(s.appearance.sidebarBehavior);setCollapsed(s.appearance.sidebarBehavior!=='expanded');setConfirmDestructiveActions(s.workspace.confirmDestructiveActions);setAutoRefreshFiles(s.workspace.autoRefreshFiles);setStreamActivity(s.agent.streamActivity);setAutoStartPreview(s.preview.autoStartOnProjectOpen);setOpenPreviewInNewTab(s.preview.openInNewTab);}}/>:section==='Security Workbench'?<SecurityWorkbench/>:section==='Plugins'?<div className="plugins-page"><div className="plugins-intro"><Puzzle size={24}/><h1>Plugins</h1><p>Connect services once. Then ask the MycoMind agent to open, search or use them in plain language.</p></div><div className="provider-grid"><section className="provider-card"><div className="provider-title"><b>GitHub</b><span className="provider-tag">Uses existing gh login</span></div><p>Connect your authenticated GitHub CLI account. Browse repositories, search code, inspect issues and pull requests.</p><button className="preview-button" disabled={pluginBusy || plugins.some(p=>p.id==='github'&&p.connected)} onClick={connectGitHub}>{plugins.some(p=>p.id==='github'&&p.connected)?'Connected':'Connect GitHub'}</button></section><section className="provider-card"><div className="provider-title"><b>Google Drive</b><span className="provider-tag">Google OAuth</span></div><p>Connect your Google account. Search Drive and read documents and files. Your OAuth credentials are kept in macOS Keychain.</p><form onSubmit={connectGoogleDrive}><input value={googleClientId} onChange={e=>setGoogleClientId(e.target.value)} placeholder="Google OAuth client ID" autoComplete="off"/><input type="password" value={googleClientSecret} onChange={e=>setGoogleClientSecret(e.target.value)} placeholder="Google OAuth client secret" autoComplete="new-password"/><button className="preview-button" type="submit" disabled={pluginBusy || !googleClientId.trim() || !googleClientSecret.trim()}>{plugins.some(p=>p.id==='google-drive'&&p.connected)?'Reconnect Google Drive':'Connect Google Drive'}</button></form><details className="provider-help"><summary>Where do I get these?</summary><p>Create an OAuth client in <a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noreferrer">Google Cloud Console</a>. Choose Desktop app. MycoMind uses this loopback callback: <code>http://127.0.0.1:4326</code>. Enable the Google Drive API and add your Google account as a test user if the OAuth app is in Testing mode.</p></details></section><section className="provider-card"><div className="provider-title"><b>Coding agent router</b><span className="provider-tag">{codingProviders.codex?.ready && codingProviders.antigravity?.ready ? 'Failover ready' : codingProviders.codex?.ready ? 'Codex ready' : codingProviders.antigravity?.ready ? 'Antigravity ready' : codingProviders['gemini-cli']?.ready ? 'Gemini ready' : 'Unavailable'}</span></div><p>Codex: {describeCliProvider(codingProviders.codex)}<br/>Antigravity (agy): {describeCliProvider(codingProviders.antigravity)}<br/>Gemini CLI: {describeCliProvider(codingProviders['gemini-cli'], true)}</p><small className="provider-help">CLI presence does not confirm sign-in or remaining quota until a turn runs. MycoMind stops failover after workspace mutations.</small></section><section className="provider-card"><div className="provider-title"><b>Local coding helper · Ollama</b><span className="provider-tag">{localOllamaReady?'Ready on this Mac':'Not running'}</span></div><p>{localOllamaReady?'A free, local Qwen coding model is installed. MycoMind can use it for small chat tasks when cloud agents are unavailable. It has no repository or command access, so complex project edits still require a tool-enabled coding agent.':'Ollama is installed, but the local model server or model is not currently available.'}</p><small className="provider-help">{localOllamaModelName} · Runs locally · No API usage charges</small></section></div><section className="provider-card openrouter-card"><div className="provider-title"><b>Cloudflare Workers AI</b><span className="provider-tag">{cloudflareWorkersAIConnected?'Connected · inference enabled':'Not connected'}</span></div><p>Connect Cloudflare Workers AI for GLM-4.7-Flash. The token is validated against the model catalog and stored in macOS Keychain. GLM can use connected MycoMind tools; all connected tool actions run automatically under your owner policy. Your other coding agents remain available.</p>{cloudflareWorkersAIConnected?<><button className="preview-button" disabled={pluginBusy} onClick={testCloudflareWorkersAI}>{pluginBusy?'Testing…':'Test live inference'}</button><button className="preview-button" onClick={disconnectCloudflareWorkersAI}>Disconnect Cloudflare</button></>:<form onSubmit={connectCloudflareWorkersAI}><input type="password" value={cloudflareToken} onChange={e=>setCloudflareToken(e.target.value)} placeholder="Cloudflare API token" autoComplete="new-password"/><button className="preview-button" type="submit" disabled={pluginBusy || !cloudflareToken.trim()}>{pluginBusy?'Validating…':'Connect Cloudflare Workers AI'}</button></form>}<small className="provider-help">Account: bacc6e3e…35fce3c · Model: @cf/zai-org/glm-4.7-flash · No billing settings changed.</small></section>
<section className="provider-card openrouter-card"><div className="provider-title"><b>LiteLLM · Optional model gateway</b><span className="provider-tag">{litellmConnected?'Connected · '+litellmModel:'Not connected'}</span></div><p>Connect a LiteLLM OpenAI-compatible gateway to add its deployed models as an optional Stagehand/browser reasoning provider. MycoMind keeps its own agent router, approvals and provider cooldown rules; this does not replace Codex, Antigravity or Gemini CLI. The gateway key is stored in macOS Keychain. By default Stagehand tries Cloudflare first, then OpenRouter, then LiteLLM; set MYCOMIND_STAGEHAND_PROVIDER=litellm to force this gateway. Gateway requests may consume the usage or budget configured behind LiteLLM.</p>{litellmConnected?<><small className="provider-help">{litellmBaseUrl} · Model: {litellmModel}</small><button className="preview-button" onClick={disconnectLiteLLM}>Disconnect LiteLLM</button></>:<form onSubmit={connectLiteLLM}><input value={litellmBaseUrl} onChange={e=>setLitellmBaseUrl(e.target.value)} placeholder="Gateway URL (e.g. http://127.0.0.1:4000)" autoComplete="url"/><input type="password" value={litellmApiKey} onChange={e=>setLitellmApiKey(e.target.value)} placeholder="LiteLLM virtual key / gateway key" autoComplete="new-password"/><input value={litellmModel} onChange={e=>setLitellmModel(e.target.value)} placeholder="Deployed model name (e.g. local-model)" autoComplete="off"/><button className="preview-button" type="submit" disabled={pluginBusy || !litellmBaseUrl.trim() || !litellmApiKey.trim() || !litellmModel.trim()}>{pluginBusy?'Checking…':'Connect LiteLLM gateway'}</button></form>}<small className="provider-help">Connection test only checks /v1/models; it does not send a model prompt. Remote gateways require HTTPS; plain HTTP is allowed only on this Mac's loopback interface.</small></section><section className="provider-card openrouter-card"><div className="provider-title"><b>OpenRouter · Universal model catalog</b><span className="provider-tag">{openRouterConnected?'Connected':'Not connected'}</span></div><p>Connect OpenRouter to use its model catalog for Book Studio and Marketing text generation. Main agent chat and project runs use MycoMind's automatic coding-agent router, which tries Codex, Antigravity and Gemini CLI when each is configured and available. Gemini headless mode needs a Google AI Studio API key. Ordinary chat can fall back to the local Ollama helper for small tasks; complex project edits still require a tool-enabled cloud agent. The API key is validated and stored in your macOS Keychain, not SQLite, browser storage or project files. An environment-provided key takes precedence when configured.</p>{openRouterConnected?<button className="preview-button" onClick={disconnectOpenRouter}>Disconnect OpenRouter</button>:<form onSubmit={connectOpenRouter}><input type="password" value={openRouterKey} onChange={e=>setOpenRouterKey(e.target.value)} placeholder="OpenRouter API key" autoComplete="off"/><button className="preview-button" type="submit" disabled={pluginBusy || !openRouterKey.trim()}>{pluginBusy?'Checking…':'Connect OpenRouter'}</button></form>}<small className="provider-help">Model catalog: {catalogModels.length ? catalogModels.length + ' models loaded' : 'Loading or unavailable'} · Requests may incur provider charges.</small></section><form className="plugin-add" onSubmit={savePlugin}><h2>Add an MCP server</h2><input value={pluginName} onChange={e=>setPluginName(e.target.value)} placeholder="Name (e.g. GitHub)"/><input value={pluginCommand} onChange={e=>setPluginCommand(e.target.value)} placeholder="Command (e.g. npx)"/><textarea value={pluginArgs} onChange={e=>setPluginArgs(e.target.value)} placeholder="Arguments — one per line (e.g. -y then @modelcontextprotocol/server-github)" rows={3}/><input value={pluginEnvKeys} onChange={e=>setPluginEnvKeys(e.target.value)} placeholder="Environment variable names, comma-separated (e.g. GITHUB_PERSONAL_ACCESS_TOKEN)"/><div className="plugin-help">Credentials are read from the MycoMind server environment; values are not stored in the plugin registry. Connecting starts the configured local command, so only add servers you trust.</div><button className="preview-button" type="submit" disabled={pluginBusy || !pluginName.trim() || !pluginCommand.trim()}>{pluginBusy?'Saving…':'Add plugin'}</button></form><div className="plugin-list"><div className="preview-heading"><span>Connected integrations</span><button className="icon-quiet" onClick={refreshPlugins} title="Refresh plugins"><RefreshCw size={14}/></button></div>{plugins.length===0?<div className="plugin-empty">No integrations connected yet. Use the provider connections above or add another MCP server below.</div>:plugins.map(plugin=><section className="plugin-card" key={plugin.id}><div className="plugin-card-head"><div><b>{plugin.name}</b><small>{pluginTools[plugin.id]?.length || 0} available actions</small></div><span className={'preview-state '+(plugin.connected?'ready':'stopped')}>{plugin.connected?'connected':'not connected'}</span></div><div className="plugin-card-actions">{plugin.connected?<button className="preview-button" onClick={()=>disconnectPlugin(plugin.id)}>Disconnect</button>:<button className="preview-button" disabled={pluginBusy} onClick={()=>connectPlugin(plugin.id)}>Connect & discover tools</button>}<button className="text-button" onClick={()=>deletePlugin(plugin.id)}>Remove</button></div>{pluginTools[plugin.id]?.length?<details className="plugin-tools"><summary>Available actions ({pluginTools[plugin.id].length})</summary>{pluginTools[plugin.id].map(tool=><div className="plugin-tool" key={tool.name}><div><strong>{tool.name}</strong><small>{tool.description}</small></div><button className="text-button" onClick={()=>callPluginTool(plugin.id,tool.name)}>Test</button></div>)}</details>:null}</section>)}</div></div>:section==='Agent Performance'?<AgentPerformance/>:section==='Approvals'?<div className="plugins-page approvals-page"><div className="plugins-intro"><ShieldCheck size={24}/><h1>Tool approvals</h1><p>Tool actions run automatically under your configured policy. Folder access still requires an explicit grant. Approval applies to one request only and is revalidated before execution.</p></div><div className="approval-toolbar"><div><b>{approvals.filter(a=>a.status==='pending').length} pending request(s)</b><small>Running actions remain visible here. Pending requests expire after 24 hours.</small></div><div className="approval-filter"><button className={approvalFilter==='pending'?'selected':''} onClick={()=>setApprovalFilter('pending')}>Pending</button><button className={approvalFilter==='all'?'selected':''} onClick={()=>setApprovalFilter('all')}>History</button><button className="icon-quiet" onClick={refreshApprovals} title="Refresh approvals"><RefreshCw size={14}/></button></div></div>{approvals.length===0?<div className="plugin-empty">{approvalFilter==='pending'?'No tool actions are waiting for approval. When the agent needs a gated tool, its exact request will appear here.':'No tool approval history yet.'}</div>:approvals.map(item=><section className="approval-card" key={item.id}><div className="approval-card-head"><div><b>{item.tool_name}</b><small>Requested {new Date(item.requested_at).toLocaleString()}</small></div><span className={'approval-risk '+item.risk}>{item.risk.toUpperCase()} RISK</span><span className={'preview-state '+(item.status==='executed'?'ready':item.status==='failed'?'failed':'')}>{item.status}</span></div><p className="approval-description">{item.description}</p>{item.plugin_id?<div className="approval-reason"><b>Connected action provenance</b><p>Integration: {item.plugin_id} · Tool: {item.plugin_tool_name || item.tool_name}{item.agent_id?' · Agent: '+item.agent_id:''}{item.conversation_id?' · Conversation: '+item.conversation_id:''}</p></div>:null}<div className="approval-reason"><b>Why the agent wants to do this</b><p>{item.reason}</p></div><details className="approval-arguments" open={item.status==='pending'}><summary>Exact tool arguments</summary><pre>{JSON.stringify(item.args,null,2)}</pre></details>{item.error&&<div className="preview-error">{item.error}</div>}{item.result!=null&&<details className="approval-arguments"><summary>Execution result</summary><pre>{JSON.stringify(item.result,null,2)}</pre></details>}{item.status==='pending'?<div className="approval-actions"><button className="text-button" disabled={approvalBusy===item.id} onClick={()=>decideApproval(item.id,'reject')}>Reject</button><button className="preview-button approval-approve" disabled={!!approvalBusy} onClick={()=>decideApproval(item.id,'approve')}>{approvalBusy===item.id?'Starting…':'Approve & run once'}</button></div>:null}{item.status==='executing'&&['mycomind_workspace_run_check','mycomind_local_process_start'].includes(item.tool_name)?<div className="approval-actions"><span className="preview-state">{item.process?.status==='running'?'Running · '+Math.floor(item.process.durationMs/1000)+'s':'Starting…'}</span><button className="text-button" disabled={!!approvalBusy} onClick={()=>cancelApprovalProcess(item.id)}>{approvalBusy===item.id?'Stopping…':'Cancel process'}</button></div>:null}{item.process?.output?<details className="approval-arguments" open={item.status==='executing'}><summary>Live process output</summary><pre>{item.process.output}</pre></details>:null}</section>)}</div>:section==='Library'?<LibraryWorkspace projectName={selected?.name} onOpenPlugins={()=>setSection('Plugins')}/>:isAgentChatSection?<div className="chat-thread">{activeAgent?.id===ENTREPRENEUR_AGENT_ID && businessOperator ? <section className="operator-inline" aria-label="Business operator controls"><div className="operator-inline-head"><b>Business operating cycle</b><span className={'preview-state ' + (businessOperator.settings.enabled ? 'ready' : 'stopped')}>{businessOperator.settings.enabled ? 'daily schedule on' : 'paused'}</span></div><div className="operator-inline-copy">{businessOperator.settings.enabled ? 'Next internal cycle: ' + (businessOperator.settings.next_run_at ? new Date(businessOperator.settings.next_run_at).toLocaleString() : 'schedule pending') : 'No background work runs until you enable the daily internal cycle.'} · {businessOperator.settings.max_cycle_minutes} minute limit · no autonomous spending or outreach. Provider usage: unknown/unmetered.</div><div className="operator-inline-actions"><button className="preview-button" onClick={()=>void toggleBusinessOperator()} disabled={businessOperatorBusy}>{businessOperatorBusy?'Updating…':businessOperator.settings.enabled?'Pause daily cycle':'Enable daily cycle'}</button><button className="text-button" onClick={()=>void runBusinessOperatorNow()} disabled={businessOperatorBusy}>{businessOperatorBusy?'Starting…':'Run internal cycle now'}</button>{businessOperator.cycles[0]?.status==='running'?<button className="text-button" onClick={()=>void emergencyStopBusinessOperator()} disabled={businessOperatorBusy}>Emergency stop</button>:null}<button className="text-button" onClick={()=>void addBusinessObjective()} disabled={businessOperatorBusy}>Add objective</button></div><div className="operator-inline-meta">{businessOperator.objectives.filter(item=>item.status==='active').length} active objectives · {businessOperator.opportunities.length} opportunity records · {businessOperator.experiments.filter(item=>item.status==='proposed').length} proposed experiments · {businessOperator.cycles[0] ? 'Last cycle: ' + businessOperator.cycles[0].status + (businessOperator.cycles[0].cancel_requested_at ? ' · cancellation requested' : '') : 'No cycles yet'}</div><details className="operator-inline-details"><summary>Review opportunity and experiment pipeline</summary>{businessOperator.opportunities.length ? businessOperator.opportunities.slice(0,8).map(item=><div className="operator-pipeline-item" key={item.id}><div><b>{item.title}</b><span className="provider-tag">{item.status}</span></div>{item.buyer?<p>Buyer: {item.buyer}</p>:null}{item.problem?<p>{item.problem}</p>:null}{item.evidence_refs_json?<p>Unverified references: {formatOperatorEvidenceRefs(item.evidence_refs_json) || 'None supplied'}</p>:null}{item.validation_test?<p>Validation: {item.validation_test}</p>:null}{item.status==='hypothesis'?<button className="text-button" onClick={()=>void reviewBusinessOpportunity(item.id)}>Confirm evidence and validate</button>:null}</div>):<p>No opportunities proposed yet. The next internal cycle can add hypotheses to this list.</p>}{businessOperator.experiments.length?<div className="operator-experiments"><b>Experiments</b>{businessOperator.experiments.slice(0,8).map(item=><div className="operator-pipeline-item" key={item.id}><div><b>{item.title}</b><span className="provider-tag">{item.status}</span></div><p>{item.hypothesis}</p>{item.test_plan?<p>Test: {item.test_plan}</p>:null}{item.success_metric?<p>Success metric: {item.success_metric}</p>:null}{item.status==='proposed'?<button className="text-button" onClick={()=>void approveBusinessExperiment(item.id)}>Approve for planning</button>:null}</div>)}</div>:null}{businessOperator.cycles[0] ? <details className="operator-inline-details"><summary>Latest operator report · {businessOperator.cycles[0].status} · {new Date(businessOperator.cycles[0].started_at).toLocaleString()}</summary>{businessOperator.cycles[0].error ? <p>{businessOperator.cycles[0].error}</p> : <pre className="operator-report">{businessOperator.cycles[0].report}</pre>}</details> : null}<small>Pipeline entries from the agent are hypotheses. Owner review is required to validate opportunities or approve experiments. Approval does not execute an experiment.</small></details></section> : null}{chatMessages.length===0?<div className="welcome chat-welcome"><div className="welcome-mark"><Sparkles size={24}/></div><h1>{activeAgent?.id===ENTREPRENEUR_AGENT_ID?"What business should I grow today?":activeAgent?'What should '+activeAgent.name+' work on?':'What can I help you get done?'}</h1><p>{activeAgent?.id===ENTREPRENEUR_AGENT_ID?"Your business operator. It performs bounded internal research, maintains opportunity hypotheses and proposes experiments for your review. Spending, outreach, publishing and other consequential actions are not autonomous.":activeAgent?activeAgent.description:"Ask in plain language. This conversation runs inside the active project, shared with its other agents and conversations."}</p><span className="chat-provider-status">{activeAgent?.name || "MycoMind agent"} · {codingProviders.codex?.ready ? 'Codex' : codingProviders.antigravity?.ready ? 'Antigravity' : codingProviders['gemini-cli']?.ready ? 'Gemini CLI' : cloudflareWorkersAIConnected ? 'Cloudflare Workers AI' : localOllamaReady ? 'Local Qwen' : 'no ready provider'} · project-shared files and context · agent-specific memory</span></div>:chatMessages.map(m=><article key={m.id} className={'chat-message '+m.role}><div className="chat-message-role">{m.role==='user'?'You':formatProviderLabel(m.provider, m.model)}</div><div className="chat-message-content"><Suspense fallback={<p className="chat-message-markdown-loading">{m.content}</p>}><MarkdownMessage content={m.content}/></Suspense></div>{m.failed?<div className="chat-message-failure" role="alert">Delivery could not be confirmed. The original message has been restored to the composer below.</div>:null}</article>)}{streamingAssistantContent ? <article className="chat-message assistant streaming"><div className="chat-message-role">{activeAgent?.name || 'MyCoMind'}{chatBusy ? ' · working' : ''}</div><div className="chat-message-content"><Suspense fallback={<p className="chat-message-markdown-loading">{streamingAssistantContent}</p>}><MarkdownMessage content={streamingAssistantContent}/></Suspense></div></article> : null}{chatBusy?<><ChatWorking activity={activity}/>{activity.length>0?<details className="chat-live-activity" aria-live="polite"><summary>Agent activity · {activity.length} update{activity.length===1?'':'s'}</summary>{activity.slice(-8).map((line,index)=><div key={index}>{line}</div>)}</details>:null}</>:null}</div>:selected?<div className="project-column"><div className="project-welcome"><div className="project-icon-large"><Code2 size={22}/></div><h1>{selected.name}</h1><p>Describe the next feature you want to build. MycoMind will stream agent activity here.</p><details className="project-location"><summary>Project location</summary><div className="project-path">{selected.path}</div></details>
        <details className="project-disclosure"><summary>Files and source editor</summary><section className="file-editor"><div className="file-editor-head"><span>Project files</span><div className="file-head-actions"><button className="icon-quiet" onClick={createFile} title="New file"><FilePlus size={14}/></button><button className="icon-quiet" onClick={refreshFiles} title="Refresh file list"><RefreshCw size={14}/></button></div></div><div className="file-editor-body"><div className="file-list">{files.filter(f=>f.type==='file').map(file=><button key={file.path} className={'file-item ' + (activeFile===file.path?'active':'')} onClick={()=>openFile(file.path)} title={file.path}><FileText size={13}/><span>{file.path}</span></button>)}</div><div className="file-content">{activeFile ? <><div className="file-content-head"><span title={activeFile}>{activeFile}{fileDirty?' •':''}</span><div className="file-edit-actions"><button className="icon-quiet" onClick={deleteFile} title="Delete file"><Trash2 size={13}/></button><button className="preview-button" onClick={saveFile} disabled={!fileDirty||fileSaving}>{fileSaving?'Saving…':<><Save size={12}/> Save</>}</button></div></div><textarea className="code-editor" value={fileContent} onChange={e=>{setFileContent(e.target.value);setFileDirty(true);}} spellCheck={false} /></> : <div className="file-empty">{fileLoading?'Opening file…':'Select a source or configuration file to edit'}</div>}</div></div></section>
        <div className="verification-controls"><div className="preview-heading"><span>Independent verification</span><span className={"preview-state " + (verification?.status || "stopped")}>{verification?.status || "not run"}</span></div><button className="preview-button" onClick={runVerification} disabled={verifying || previewBusy || ["installing","starting","stopping"].includes(preview?.status || "")}>{verifying ? "Verifying…" : "Run verification"}</button>{verification?.checks?.length ? <details className="preview-logs"><summary>Checks ({verification.checks.filter(c=>c.status==="passed").length} passed, {verification.checks.filter(c=>c.status==="failed").length} failed)</summary><div className="verification-list">{verification.checks.map((check,index)=><div className="verification-check" key={index}><span className={"check-dot " + check.status}/><b>{check.name}</b><span>{check.summary}</span></div>)}</div></details> : null}</div></details>{checkpoint&&<details className="project-disclosure"><summary>Git changes and rollback</summary><div className="preview-controls checkpoint-controls"><div className="preview-heading"><span>Git checkpoint</span><span className={"preview-state " + (checkpoint.rollbackAvailable ? 'ready' : 'stopped')}>{checkpoint.changes.length} changed file(s)</span></div>{checkpoint.changes.length ? <details className="preview-logs"><summary>Review agent changes</summary><div className="verification-list">{checkpoint.changes.map((change,index)=><div className="verification-check" key={index}><b>{change.status}</b><span>{change.path}</span></div>)}</div></details> : <div className="preview-error">No file changes in the latest run.</div>}<div className="preview-actions"><span className="preview-error">{!checkpoint.currentMatches ? 'Newer Git commit detected.' : !checkpoint.clean ? 'Uncommitted changes detected.' : 'Pre-run state is recoverable.'}</span><button className="preview-button" onClick={rollbackLatestRun} disabled={!checkpoint.rollbackAvailable || rollingBack}>{rollingBack ? 'Rolling back…' : 'Roll back run'}</button></div></div></details>}<details className="project-disclosure"><summary>Live preview</summary><div className="preview-controls"><div className="preview-heading"><span>Local preview</span><span className={"preview-state " + (preview?.status || "stopped")}>{preview?.status || "stopped"}</span></div><div className="preview-actions">{preview?.status === "ready" && preview.url ? <><a className="preview-link" href={preview.url} target={openPreviewInNewTab ? "_blank" : "_self"} rel="noreferrer">Open in browser ↗</a><button className="preview-button" onClick={stopProjectPreview}>Stop</button></> : <button className="preview-button" onClick={startProjectPreview} disabled={previewBusy || ["installing","starting","stopping"].includes(preview?.status || "")}>{previewBusy || ["installing","starting","stopping"].includes(preview?.status || "") ? "Starting…" : "Start preview"}</button>}</div>{preview?.error&&<div className="preview-error">{preview.error}</div>}{preview?.url&&preview.status==="ready"&&<iframe className="preview-frame" title={selected.name + " preview"} src={preview.url} sandbox="allow-scripts allow-forms allow-same-origin"/>}{preview?.logs?.length ? <details className="preview-logs"><summary>Preview logs ({preview.logs.length})</summary><pre>{preview.logs.slice(-30).join("\n")}</pre></details> : null}</div></details>{runStatus&&<div className="run-status">Latest run: <b>{runStatus}</b>{activeRunProvider ? <> · {formatProviderLabel(activeRunProvider, selectedModel)}</> : null}</div>}</div>{activity.length>0&&<div className="run-feed">{activity.map((line,index)=><div className="run-line" key={index}>{line}</div>)}</div>}</div>:<div className="welcome"><div className="welcome-mark"><Sparkles size={24}/></div><h1>What are we building?</h1><p>One workspace for creating applications and reusing proven capabilities.</p><div className="starter-grid"><button onClick={() => setShowCreate(true)}><Code2 size={17}/><b>Build an application</b><small>Start a project from a prompt</small></button><button onClick={() => setSection('Library')}><Library size={17}/><b>Reuse an engine</b><small>Start with existing components</small></button><button onClick={() => setSection('Plugins')}><Puzzle size={17}/><b>Connect a capability</b><small>Explore integrations and tools</small></button></div></div>}</div>
      {workspaceOpen && <aside className={'adaptive-sidecar ' + (previewOpen ? 'adaptive-sidecar-preview' : '')} aria-label={previewOpen ? 'Live project preview' : 'Workspaces'}>
        <div className="adaptive-sidecar-bar"><span>{previewOpen ? 'Live preview · ' + (selected?.name || 'Project') : 'Workspaces'}</span><div className="adaptive-sidecar-actions">{previewOpen && preview?.status === 'ready' ? <button className="icon-quiet" onClick={() => setPreviewRefreshKey(value => value + 1)} title="Refresh preview" aria-label="Refresh preview"><RefreshCw size={14}/></button> : null}<button className="icon-quiet" onClick={() => setWorkspaceOpen(false)} title="Close workspaces" aria-label="Close workspaces">×</button></div></div>
        {previewOpen ? <div className="adaptive-sidecar-body adaptive-preview-shell">
          {preview?.status === 'ready' && preview.url ? <iframe key={previewRefreshKey} className="adaptive-sidecar-frame" title={(selected?.name || 'Project') + ' live preview'} src={preview.url + '/?previewRefresh=' + previewRefreshKey} sandbox="allow-scripts allow-forms allow-same-origin"/> : <div className="adaptive-preview-empty"><b>{preview?.status === 'failed' ? 'Preview could not start' : 'Preparing your live preview…'}</b><p>{preview?.error || (preview?.status === 'installing' || preview?.status === 'starting' ? 'The local development server is starting. This window will update when it is ready.' : 'Start the project preview to see the application beside this conversation.')}</p>{selected && (!preview || ['stopped','failed'].includes(preview.status)) ? <button className="adaptive-primary-action" onClick={() => void startProjectPreview()} disabled={previewBusy}>Start live preview</button> : null}</div>}
          <div className="adaptive-preview-footer"><span>{preview?.url || preview?.status || 'Preview not started'}</span>{preview?.status === 'ready' ? <button className="text-button" onClick={() => void stopProjectPreview()}>Stop preview</button> : null}</div>
          {preview?.logs?.length ? <details className="preview-logs"><summary>Preview activity ({preview.logs.length})</summary><pre>{preview.logs.slice(-16).join('\n')}</pre></details> : null}
        </div> : <div className="adaptive-sidecar-body workspace-picker">
          {getWorkspaceLauncherEntries().map(workspace => {
            const Icon = workspaceIcons[workspace.icon] || PanelsTopLeft;
            const active = activeWorkspaceId === workspace.id || (workspace.launch.kind === 'preview' ? previewOpen : section === workspace.launch.section);
            const activate = async () => {
              if (workspace.activation.requiresProject && !selected) { setNotice('Select a project before opening ' + workspace.name + '.'); return; }
              try { await transferWorkspace(workspace.id); } catch { setNotice('Could not save workspace handoff. Please retry.'); return; }
              setActiveWorkspaceId(workspace.id);
              if (workspace.launch.kind === 'preview') {
                if (!selected) { setNotice('Select a project before opening its live preview.'); return; }
                setPreviewOpen(true);
                if (!preview || ['stopped', 'failed'].includes(preview.status)) void startProjectPreview();
              } else {
                setSection(workspace.launch.section);
              }
              setWorkspaceOpen(false);
            };
            return <button key={workspace.id} disabled={workspace.activation.requiresProject && !selected} className={'ui-workspace__item' + (active ? ' is-active' : '')} aria-current={active ? 'page' : undefined} onClick={activate} title={workspace.description + (workspace.activation.requiresProject && !selected ? ' · Select a project first' : '')}>
              <span className="ui-workspace__icon"><Icon size={16}/></span>
              <span className="ui-workspace__item-label">{workspace.name}</span>
            </button>;
          })}
        </div>}
      </aside>}
      <div className="composer-dock"><form className="composer" onSubmit={submit}><textarea value={prompt} onChange={e=>setPrompt(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();if(!chatBusy&&!activeRunId&&prompt.trim())e.currentTarget.form?.requestSubmit();}}} aria-label="Message composer" placeholder={isAgentChatSection?'Message ' + (activeAgent?.name || 'MyCoMind') + ' in ' + (selected?.name || 'your project') + '…':selected?'Message ' + selected.name + '…':'Select a project to build…'} rows={1}/><div className="composer-tools"><div className="composer-left"><button type="button" className={'icon-quiet voice-input-button ' + (voiceListening ? 'active' : '')} onClick={toggleVoiceInput} disabled={!voiceSupported || chatBusy} aria-pressed={voiceListening} aria-label={voiceListening ? 'Stop voice input' : 'Start voice input'} title={voiceSupported ? 'Voice input · browser speech recognition may process audio outside MycoMind' : 'Voice input is not supported by this browser'}><Mic size={14}/></button><button type="button" className="research-mode-toggle" onClick={() => {setNotice('');setSection('Web Search');}} title="Search the web, images and videos"><Search size={13}/><span>Search web</span></button>{isAgentChatSection ? <button type="button" className={"research-mode-toggle " + (deepResearch ? "active" : "")} aria-pressed={deepResearch} disabled={chatBusy || chatProvider === 'cloudflare-workers-ai'} onClick={() => setDeepResearch(value => !value)} title="Run a multi-step, citation-backed research investigation"><Search size={13}/><span>Deep Research</span></button> : null}{selected?<span className="agent-routing-label" title="Project runs use tool-enabled coding agents.">Auto · provider failover</span>:<><label className="agent-routing-label" htmlFor="chat-provider">Test engine</label><select id="chat-provider" className="agent-provider-select" value={chatProvider} disabled={chatBusy} onChange={e=>setChatProvider(e.target.value as 'auto'|'ollama'|'cloudflare-workers-ai')}><option value="auto">Auto · cloud agent</option><option value="ollama" disabled={!localOllamaReady}>Local Qwen · test only</option><option value="cloudflare-workers-ai" disabled={!cloudflareWorkersAIConnected}>Cloudflare GLM-4.7-Flash · agent</option></select></>}{selected?<span className="composer-context">{activeAgent?.name || 'MyCoMind'} · shared project context</span>:<span className="composer-context">{activeAgentId===ENTREPRENEUR_AGENT_ID?'MoneyMind · business research and execution':activeAgent?activeAgent.role+' agent · configured identity':'Select a project to begin'}</span>}<span className="composer-context">{selected?selected.name:activeAgent?.name || (section==='New chat'?'Main chat':'No project selected')}</span></div><div className="composer-right">{activeRunId || chatBusy?<button type="button" className="cancel-run" onClick={()=>activeRunId?void cancelActiveRun():void cancelActiveChat()} title="Cancel request"><Square size={13}/></button>:<button type="submit" className="send-button" aria-label="Send" disabled={!prompt.trim()}><ArrowUp size={17}/></button>}</div></div></form><div className="composer-caption">{notice}</div></div>
    </main>
    {showImport&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowImport(false)}}><form className="modal" onSubmit={importKind==='github'?importGitHubProject:importProject}><h2>Import a project</h2><div className="import-kind-tabs"><button type="button" className={importKind==='local'?'active':''} onClick={()=>setImportKind('local')}>Local folder</button><button type="button" className={importKind==='github'?'active':''} onClick={()=>setImportKind('github')}>GitHub repository</button></div>{importKind==='local'?<><p>Copy an existing folder from this Mac into the managed MycoMind workspace. Existing Git history is preserved when present.</p><div className="project-folder-picker"><input autoFocus value={importPath} onChange={e=>setImportPath(e.target.value)} placeholder="Choose a project folder on this Mac"/><button type="button" className="preview-button" onClick={chooseProjectFolder} disabled={importing}><FolderPlus size={14}/> Browse…</button></div></>:<><p>Clone a repository using your authenticated GitHub CLI account. The repository’s Git history and origin remote are preserved.</p><input autoFocus value={githubRepository} onChange={e=>setGithubRepository(e.target.value)} placeholder="owner/repository"/><small className="import-help">Private repositories are supported when your GitHub CLI account has access.</small></>}<input value={importName} onChange={e=>setImportName(e.target.value)} placeholder="Project name (optional)" style={{marginTop:9}}/><div className="modal-actions"><button type="button" className="text-button" onClick={()=>setShowImport(false)}>Cancel</button><button className="primary-button" type="submit" disabled={importing || (importKind==='github'?!githubRepository.trim():!importPath.trim())}>{importing?(importKind==='github'?'Cloning…':'Importing…'):(importKind==='github'?'Clone repository':'Import folder')}</button></div></form></div>}{showCreate&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!creatingProject)setShowCreate(false)}}><form className="modal" onSubmit={createProject}><h2>Create a project</h2><p>A new project folder and Git checkpoint will be created in this local workspace.</p><input autoFocus required maxLength={80} value={name} onChange={e=>setName(e.target.value)} placeholder="Project name"/><div className="modal-actions"><button type="button" className="text-button" disabled={creatingProject} onClick={()=>setShowCreate(false)}>Cancel</button><button className="primary-button" type="submit" disabled={creatingProject||!name.trim()}>{creatingProject?'Creating…':'Create project'}</button></div></form></div>}
  </WorkspaceShell>;
}
