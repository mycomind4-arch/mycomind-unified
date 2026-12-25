import { useEffect, useState } from 'react';
import { Activity, Bot, FolderOpen, Monitor, Puzzle, ShieldCheck, SlidersHorizontal, Save, Users } from 'lucide-react';
import { Library } from 'lucide-react';
import { MediaStudio } from './MediaStudio';
import { LibraryWorkspace } from './LibraryWorkspace';
import { AntigravityAccountsPanel } from './AntigravityAccountsPanel';

export type AppSettings = {
  appearance: { density: 'comfortable' | 'compact'; sidebarBehavior: 'auto' | 'expanded' | 'collapsed' };
  workspace: { confirmDestructiveActions: boolean; autoRefreshFiles: boolean };
  agent: { defaultMode: 'codex'; streamActivity: boolean };
  preview: { autoStartOnProjectOpen: boolean; openInNewTab: boolean };
};
export const defaultAppSettings: AppSettings = {
  appearance: { density: 'comfortable', sidebarBehavior: 'auto' },
  workspace: { confirmDestructiveActions: false, autoRefreshFiles: true },
  agent: { defaultMode: 'codex', streamActivity: true },
  preview: { autoStartOnProjectOpen: false, openInNewTab: true }
};

type Props = { onSaved: (settings: AppSettings) => void; onOpenPlugins: () => void };
type Section = 'legacy-media' | 'library' | 'general' | 'appearance' | 'workspace' | 'agent' | 'providers' | 'preview' | 'privacy';
const sections: { id: Section; label: string; icon: typeof SlidersHorizontal }[] = [
  { id: 'general', label: 'General', icon: SlidersHorizontal },
  { id: 'library', label: 'Engine library', icon: Library },
  { id: 'legacy-media', label: 'Unassigned media', icon: FolderOpen },
  { id: 'appearance', label: 'Appearance', icon: Monitor },
  { id: 'workspace', label: 'Workspace', icon: FolderOpen },
  { id: 'agent', label: 'Agent', icon: Bot },
  { id: 'providers', label: 'AI accounts', icon: Users },
  { id: 'preview', label: 'Preview', icon: Activity },
  { id: 'privacy', label: 'Privacy & safety', icon: ShieldCheck }
];

type ToggleProps = { title: string; description: string; checked: boolean; onChange: (value: boolean) => void };
function SettingToggle({ title, description, checked, onChange }: ToggleProps) {
  return <label className="setting-toggle"><span><b>{title}</b><small>{description}</small></span><input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)}/><i/></label>;
}
type SelectProps = { title: string; description: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void };
function SettingSelect({ title, description, value, options, onChange }: SelectProps) {
  return <label className="setting-select"><span><b>{title}</b><small>{description}</small></span><select value={value} onChange={e => onChange(e.target.value)}>{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>;
}

export function SettingsPanel({ onSaved, onOpenPlugins }: Props) {
  const [settings, setSettings] = useState<AppSettings>(defaultAppSettings);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => { try { return window.localStorage.getItem('mycomind.theme') === 'light' ? 'light' : 'dark'; } catch { return 'dark'; } });
  const [section, setSection] = useState<Section>('general');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState('Settings are stored locally on this Mac.');
  const [workspacePath, setWorkspacePath] = useState('Loading workspace path…');
  const [googleRedirectUri, setGoogleRedirectUri] = useState('http://127.0.0.1:4326');
  const [filesystemRoots, setFilesystemRoots] = useState<Array<{id:string;path:string;access:'read'|'read-write'}>>([]);
  const [filesystemPath, setFilesystemPath] = useState('');
  const [filesystemAccess, setFilesystemAccess] = useState<'read'|'read-write'>('read');
  const [filesystemBusy, setFilesystemBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([
      fetch('/api/settings').then(r => r.json()),
      fetch('/health').then(r => r.json()).catch(() => null)
    ]).then(([data, health]) => {
      if (!alive) return;
      if (data.settings) setSettings({ ...defaultAppSettings, ...data.settings,
        appearance: { ...defaultAppSettings.appearance, ...data.settings.appearance },
        workspace: { ...defaultAppSettings.workspace, ...data.settings.workspace },
        agent: { ...defaultAppSettings.agent, ...data.settings.agent, defaultMode: 'codex' },
        preview: { ...defaultAppSettings.preview, ...data.settings.preview }
      });
      setWorkspacePath(data.workspacePath || 'Workspace path unavailable');
      setGoogleRedirectUri(data.googleRedirectUri || 'Google callback unavailable');
      if (health?.ok) setMessage('Local API connected. Settings are stored in the local MycoMind database.');
    }).catch(() => setMessage('Could not load saved settings. Check that the local API is running.'))
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  useEffect(() => { document.documentElement.dataset.density = settings.appearance.density; }, [settings.appearance.density]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { window.localStorage.setItem('mycomind.theme', theme); } catch { /* storage may be unavailable */ }
    window.dispatchEvent(new CustomEvent('mycomind-theme-change', { detail: theme }));
  }, [theme]);

  async function refreshFilesystemRoots() {
    const response = await fetch('/api/filesystem/roots');
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not load approved folders.');
    setFilesystemRoots(data.roots || []);
  }
  useEffect(() => { void refreshFilesystemRoots().catch(error => setMessage(error instanceof Error ? error.message : 'Could not load approved folders.')); }, []);
  async function approveFilesystemRoot() {
    if (!filesystemPath.trim() || filesystemBusy) return;
    setFilesystemBusy(true);
    try {
      const response = await fetch('/api/filesystem/roots', { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({path:filesystemPath.trim(),access:filesystemAccess}) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not approve this folder.');
      setFilesystemPath('');
      await refreshFilesystemRoots();
      setMessage(`Approved ${data.root.path} (${data.root.access}).`);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not approve this folder.'); }
    finally { setFilesystemBusy(false); }
  }
  async function revokeFilesystemRoot(id:string) {
    if (filesystemBusy || !window.confirm('Revoke MycoMind access to this folder?')) return;
    setFilesystemBusy(true);
    try { const response = await fetch('/api/filesystem/roots/'+id,{method:'DELETE'}); const data=await response.json(); if(!response.ok || !data.revoked) throw new Error(data.error || 'Folder access could not be revoked.'); await refreshFilesystemRoots(); setMessage('Folder access revoked.'); }
    catch(error) { setMessage(error instanceof Error ? error.message : 'Could not revoke folder access.'); }
    finally { setFilesystemBusy(false); }
  }

  function update<K extends keyof AppSettings>(group: K, key: keyof AppSettings[K], value: AppSettings[K][keyof AppSettings[K]]) {
    setSettings(current => ({ ...current, [group]: { ...current[group], [key]: value } }));
    setDirty(true);
    setMessage('You have unsaved changes.');
  }
  async function save() {
    if (saving || !dirty) return;
    setSaving(true);
    try {
      const response = await fetch('/api/settings', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ settings }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save settings.');
      const next = { ...defaultAppSettings, ...data.settings,
        appearance: { ...defaultAppSettings.appearance, ...data.settings.appearance },
        workspace: { ...defaultAppSettings.workspace, ...data.settings.workspace },
        agent: { ...defaultAppSettings.agent, ...data.settings.agent, defaultMode: 'codex' },
        preview: { ...defaultAppSettings.preview, ...data.settings.preview }
      };
      setSettings(next);
      onSaved(next);
      setDirty(false);
      setMessage('All settings saved.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save settings.'); }
    finally { setSaving(false); }
  }
  function reset() { setSettings(defaultAppSettings); setDirty(true); setMessage('Defaults restored locally. Save to apply them.'); }



  return <div className="settings-page">
    <header className="settings-header"><div><div className="settings-eyebrow">MYCOMIND</div><h1>Settings</h1><p>Configure how your workspace, agents and previews behave.</p></div><div className="settings-header-actions"><button className="text-button" onClick={reset} disabled={loading || saving}>Reset defaults</button><button className="preview-button settings-save" onClick={save} disabled={loading || saving || !dirty}>{saving ? 'Saving…' : <><Save size={13}/> Save changes</>}</button></div></header>
    <div className="settings-layout">
      <nav className="settings-nav">{sections.map(item => { const Icon = item.icon; return <button key={item.id} className={section === item.id ? 'active' : ''} onClick={() => setSection(item.id)}><Icon size={15}/>{item.label}</button>; })}<div className="settings-nav-divider"/><button onClick={onOpenPlugins}><Puzzle size={15}/> Plugins & connections</button></nav>
      <main className="settings-content">
        {loading ? <div className="settings-loading">Loading saved settings…</div> : null}
        {section === 'legacy-media' && <><p>Media saved before project organization remains here, unchanged.</p><MediaStudio projectId=""/></>}
        {section === 'library' && <LibraryWorkspace onOpenPlugins={onOpenPlugins}/>}
        {section === 'general' && <><div className="settings-section-title"><h2>General</h2><p>Local application information and workspace location.</p></div><section className="settings-card"><div className="setting-row"><span><b>Workspace location</b><small>Projects imported or created by MycoMind are stored here.</small></span><code>{workspacePath}</code></div><div className="setting-row"><span><b>Google OAuth callback</b><small>Register this exact loopback URL in your Google OAuth client if you connect Drive.</small></span><code>{googleRedirectUri}</code></div><div className="setting-row"><span><b>Application mode</b><small>MycoMind runs locally on this Mac.</small></span><span className="settings-status"><i/> Local</span></div><div className="setting-row"><span><b>Connected services</b><small>Manage GitHub, Google Drive and other MCP integrations.</small></span><button className="preview-button" onClick={onOpenPlugins}>Manage plugins</button></div></section></>}
        {section === 'appearance' && <><div className="settings-section-title"><h2>Appearance</h2><p>Keep the interface focused and distraction-free.</p></div><section className="settings-card"><SettingSelect title="Interface density" description="Choose the spacing used by navigation and controls." value={settings.appearance.density} options={[{value:'comfortable',label:'Comfortable'},{value:'compact',label:'Compact'}]} onChange={v=>update('appearance','density',v as AppSettings['appearance']['density'])}/><SettingSelect title="Sidebar behavior" description="Choose whether the sidebar expands when you move your pointer over it." value={settings.appearance.sidebarBehavior} options={[{value:'auto',label:'Expand on hover'},{value:'expanded',label:'Always expanded'},{value:'collapsed',label:'Always collapsed'}]} onChange={v=>update('appearance','sidebarBehavior',v as AppSettings['appearance']['sidebarBehavior'])}/><div className="setting-row"><span><b>Color theme</b><small>Choose a dark workspace or a clean white workspace with black text. Your choice is saved on this Mac.</small></span><div className="theme-switch" role="group" aria-label="Color theme"><button type="button" className={theme === 'dark' ? 'active' : ''} aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>Dark</button><button type="button" className={theme === 'light' ? 'active' : ''} aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>Light</button></div></div></section></>}
        {section === 'workspace' && <><div className="settings-section-title"><h2>Workspace</h2><p>Control project file handling and destructive actions.</p></div><section className="settings-card"><SettingToggle title="Confirm destructive actions" description="Ask before deleting project files or removing a plugin." checked={settings.workspace.confirmDestructiveActions} onChange={v=>update('workspace','confirmDestructiveActions',v)}/><SettingToggle title="Refresh project files on open" description="Reload the file list whenever you open a project." checked={settings.workspace.autoRefreshFiles} onChange={v=>update('workspace','autoRefreshFiles',v)}/><div className="setting-note">Imported projects are copied into the MycoMind workspace. Their original folders are left untouched.</div></section><div className="settings-section-title"><h2>Approved local folders</h2><p>Give MycoMind access only to folders you choose. No additional folders are approved by default.</p></div><section className="settings-card"><div className="setting-row"><span><b>Folder path</b><small>Enter an existing absolute folder path on this Mac.</small></span><input value={filesystemPath} onChange={e=>setFilesystemPath(e.target.value)} placeholder="/Users/you/Projects/AnotherProject" autoComplete="off"/></div><div className="setting-row"><span><b>Permission</b><small>Read-write allows creating, editing and moving files. Delete is not exposed.</small></span><select value={filesystemAccess} onChange={e=>setFilesystemAccess(e.target.value as 'read'|'read-write')}><option value="read">Read only</option><option value="read-write">Read and write</option></select></div><div className="setting-row"><span><b>Grant folder access</b><small>MycoMind canonicalizes the folder path and rejects symlink escapes.</small></span><button className="preview-button" disabled={filesystemBusy || !filesystemPath.trim()} onClick={approveFilesystemRoot}>{filesystemBusy?'Saving…':'Approve folder'}</button></div>{filesystemRoots.length===0?<div className="setting-note">No additional folders approved. MycoMind can still work in its managed project and conversation workspaces.</div>:filesystemRoots.map(root=><div className="setting-row" key={root.id}><span><b>{root.path}</b><small>{root.access==='read-write'?'Read and write access':'Read-only access'}</small></span><button className="text-button" disabled={filesystemBusy} onClick={()=>void revokeFilesystemRoot(root.id)}>Revoke</button></div>)}</section></>}
        {section === 'agent' && <><div className="settings-section-title"><h2>Agent</h2><p>Control how MycoMind reports work in progress.</p></div><section className="settings-card"><div className="setting-row"><span><b>Execution</b><small>Project work uses the real Codex agent. Deterministic test adapters remain internal to automated tests.</small></span><span className="settings-status"><i/> Codex</span></div><SettingToggle title="Show live activity" description="Stream agent messages, commands and file changes into the project view." checked={settings.agent.streamActivity} onChange={v=>update('agent','streamActivity',v)}/><div className="setting-note">Agent runs are scoped to the selected project. Git checkpoints and independent verification remain enabled by the existing workflow.</div></section></>}
        {section === 'providers' && <AntigravityAccountsPanel/>}
        {section === 'preview' && <><div className="settings-section-title"><h2>Preview</h2><p>Set how local project previews are launched and opened.</p></div><section className="settings-card"><SettingToggle title="Auto-start preview when opening a project" description="Start the local preview automatically when you select a project." checked={settings.preview.autoStartOnProjectOpen} onChange={v=>update('preview','autoStartOnProjectOpen',v)}/><SettingToggle title="Open preview in a new tab" description="Keep MycoMind open when you launch a project preview." checked={settings.preview.openInNewTab} onChange={v=>update('preview','openInNewTab',v)}/><div className="setting-note">Imported code is not executed during import. A preview starts only when you request it or enable auto-start.</div></section></>}
        {section === 'privacy' && <><div className="settings-section-title"><h2>Privacy & safety</h2><p>Understand what stays on this machine and what integrations can access.</p></div><section className="settings-card"><div className="setting-row"><span><b>Local project data</b><small>Project files and app settings are stored in your local workspace and SQLite database.</small></span><span className="settings-status"><i/> On device</span></div><div className="setting-row"><span><b>Telemetry</b><small>This build does not include a product analytics or telemetry service.</small></span><span className="settings-status">Not configured</span></div><div className="setting-row"><span><b>Plugin permissions</b><small>MCP servers run as local processes and may access resources granted to their credentials.</small></span><button className="preview-button" onClick={onOpenPlugins}>Review plugins</button></div><div className="setting-note">Only connect MCP servers you trust. Disconnect a service to stop MycoMind from using its tools.</div></section></>}
        <footer className="settings-footer"><span className={dirty ? 'unsaved' : ''}>{message}</span><span>MycoMind · Local workspace</span></footer>
      </main>
    </div>
  </div>;
}
