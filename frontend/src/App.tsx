import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, AppWindow, ArrowUp, Bot, ChevronRight, Code2, FileText, Folder, FolderPlus, Image, Library, MoreHorizontal, PanelRight, Plus, Settings2, ShieldCheck, Sparkles, Video, Workflow, X } from 'lucide-react';
import { DockviewReact, type DockviewReadyEvent, type IDockviewPanelProps } from 'dockview-react';

type Mode = 'writing' | 'image' | 'video' | 'development';
type Section = 'chat' | 'projects' | 'library' | 'plugins';
type Capability = {id:string;name:string;group:string;status:string;description:string};
type ChatMessage = {role:'user'|'assistant';content:string};
type Engine = {id:string;name:string;category:string;status:string;purpose:string};
const initialProjects: {id:string;name:string;detail:string;icon:string}[] = [];
const initialCapabilities:Capability[] = [
 {id:'project.create',name:'Project creation',group:'Workspace',status:'available',description:'Create isolated project workspaces.'},
 {id:'project.import.github',name:'GitHub import',group:'Workspace',status:'planned',description:'Clone a repository into a separate project.'},
 {id:'agent.code',name:'Coding agent',group:'Agents',status:'planned',description:'Permission-scoped project editing and testing.'},
 {id:'agent.browser',name:'Browser agent',group:'Agents',status:'reference',description:'Browser automation adapter under evaluation.'},
 {id:'workflow.run',name:'Workflow engine',group:'Automation',status:'reference',description:'n8n/Dify adapter candidate; not connected yet.'},
 {id:'mcp.registry',name:'MCP integrations',group:'Plugins',status:'planned',description:'Discover and authorize external MCP servers.'},
 {id:'voice.realtime',name:'Realtime voice',group:'Voice',status:'reference',description:'LiveKit/Pipecat adapter candidates.'},
 {id:'workspace.docking',name:'Dockable workspaces',group:'Interface',status:'available',description:'Dockview-powered panels and saved layouts.'}
];
function Panel({params}:IDockviewPanelProps<{kind:string}>){
 const panels:Record<string,{title:string;description:string;icon:React.ReactNode}> = {
  preview:{title:'Live preview',description:'A running project preview will appear here.',icon:<AppWindow/>},
  activity:{title:'Agent activity',description:'Build steps, tool calls and execution events.',icon:<Activity/>},
  files:{title:'Project files',description:'Select a project to inspect its files.',icon:<Folder/>},
  library:{title:'Reusable library',description:'Engines, components and adapters available to this workspace.',icon:<Library/>},
  agents:{title:'Agent team',description:'Specialist agents and their current assignments.',icon:<Bot/>},
  jobs:{title:'Jobs',description:'Queued, active and completed work.',icon:<Activity/>},
  approvals:{title:'Approvals',description:'Actions waiting for your explicit permission.',icon:<ShieldCheck/>},
  tools:{title:'Tools and plugins',description:'Authorized tools and connected integrations.',icon:<Workflow/>}
 };
 const item=panels[params.kind]||panels.preview;
 return <div className="dock-panel"><div className="dock-panel-icon">{item.icon}</div><h3>{item.title}</h3><p>{item.description}</p><small>Workspace surface · awaiting connection</small></div>;
}
function WorkspaceDock({mode}:{mode:Mode}){
 const modePanels:Record<Mode,string[]>={
  writing:['activity','files','library'],
  image:['preview','activity','files','library'],
  video:['preview','activity','files','library'],
  development:['preview','activity','files','library','agents','jobs','approvals','tools']
 };
 const panels=modePanels[mode];
 const [validated,setValidated]=useState(false);
 const [validationError,setValidationError]=useState('');
 const components=useMemo(()=>({panel:Panel}),[]);
 useEffect(()=>{
  let cancelled=false;
  setValidated(false);setValidationError('');
  fetch('/api/workspaces/validate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:1,mode:mode,panels:panels})})
   .then(r=>r.ok?r.json():Promise.reject(new Error('Workspace configuration was rejected.')))
   .then(result=>{if(!cancelled&&result.valid)setValidated(true);})
   .catch(error=>{if(!cancelled)setValidationError(error instanceof Error?error.message:'Workspace validation failed.');});
  return ()=>{cancelled=true;};
 },[mode]);
 const onReady=useCallback((event:DockviewReadyEvent)=>{
  const titles:Record<string,string>={preview:'Preview',activity:'Activity',files:'Files',library:'Library',agents:'Agents',jobs:'Jobs',approvals:'Approvals',tools:'Tools'};
  panels.forEach((id,index)=>event.api.addPanel({id:id,component:'panel',title:titles[id],params:{kind:id},...(index?{position:{referencePanel:panels[0],direction:'within' as const}}:{})}));
 },[panels]);
 return <div className="dock-host">{validated?<DockviewReact key={mode} className="dockview-theme-abyss" components={components} onReady={onReady}/>:<div className="dock-loading">{validationError||'Preparing validated workspace…'}</div>}</div>;
}
export default function App(){
 const [section,setSection]=useState<Section>('chat');
 const [mode,setMode]=useState<Mode>('development');
 const [message,setMessage]=useState('');
 const [activeProject,setActiveProject]=useState<string|null>(null);
 const [collapsed,setCollapsed]=useState(false);
 const [showInspector,setShowInspector]=useState(true);
 const [projectName,setProjectName]=useState('');
 const [projects,setProjects]=useState(initialProjects);
 const [projectError,setProjectError]=useState('');
 const [apiState,setApiState]=useState('checking');
 const [caps,setCaps]=useState(initialCapabilities);
 const [engines,setEngines]=useState<Engine[]>([]);
 const [messages,setMessages]=useState<ChatMessage[]>([]);
 const [sending,setSending]=useState(false);
 const [chatError,setChatError]=useState('');
 const [activityStatus,setActivityStatus]=useState('');
 useEffect(()=>{
  fetch('/api/health').then(r=>r.ok?r.json():Promise.reject()).then(()=>setApiState('connected')).catch(()=>setApiState('offline'));
  fetch('/api/projects').then(r=>r.ok?r.json():Promise.reject()).then(d=>{
   const rows=Array.isArray(d)?d:(Array.isArray(d.projects)?d.projects:[]);
   setProjects(rows.map((p:any)=>({id:p.id,name:p.name,detail:'Project workspace',icon:'◈'})));
  }).catch(()=>undefined);
  fetch('/api/capabilities').then(r=>r.ok?r.json():Promise.reject()).then(d=>{
   if(Array.isArray(d.capabilities))setCaps(d.capabilities.map((c:any)=>({...c,group:c.group||c.domain||'General'})));
  }).catch(()=>undefined);
  fetch('/api/engines').then(r=>r.ok?r.json():Promise.reject()).then(d=>{
   if(Array.isArray(d.engines))setEngines(d.engines);
  }).catch(()=>undefined);
 },[]);
 useEffect(()=>{
  if(!activeProject){setMessages([]);return;}
  const controller=new AbortController();
  fetch('/api/projects/'+encodeURIComponent(activeProject)+'/messages',{signal:controller.signal})
   .then(r=>r.ok?r.json():Promise.reject())
   .then(rows=>setMessages(Array.isArray(rows)?rows.filter((m:any)=>m.role==='user'||m.role==='assistant').map((m:any)=>({role:m.role,content:String(m.content||'')})):[]))
   .catch(()=>undefined);
  return ()=>controller.abort();
 },[activeProject]);
 const quickCreateProject=async()=>{
  const used=new Set(projects.map(p=>p.name.toLowerCase()));
  let name='New Project';let suffix=2;
  while(used.has(name.toLowerCase())){name='New Project '+suffix;suffix+=1;}
  setProjectError('');
  try{
   const response=await fetch('/api/projects',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name})});
   const data=await response.json();
   if(!response.ok)throw new Error(data.detail||'Project creation failed.');
   const project={id:data.id,name:data.name,detail:'Project workspace',icon:'◈'};
   setProjects(v=>[project,...v]);setActiveProject(data.id);setSection('chat');setMessages([]);
  }catch(error){setProjectError(error instanceof Error?error.message:'Project creation failed.');setSection('projects');}
 };
 const createProject=async()=>{
  const name=projectName.trim();if(!name)return;
  setProjectError('');
  try{
   const response=await fetch('/api/projects',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name})});
   const data=await response.json();
   if(!response.ok)throw new Error(data.detail||'Project creation failed.');
   const project={id:data.id,name:data.name,detail:'Project workspace',icon:'◈'};
   setProjects(v=>[project,...v]);setActiveProject(data.id);setProjectName('');setSection('chat');setMessages([]);
  }catch(error){setProjectError(error instanceof Error?error.message:'Project creation failed.');}
 };
 const submit=async(e:React.FormEvent)=>{
  e.preventDefault();
  const text=message.trim();
  if(!text||sending)return;
  if(!activeProject){setChatError('Create or select a project before starting an agent task.');return;}
  setMessage('');setChatError('');setActivityStatus('Starting agent task…');
  setMessages(current=>[...current,{role:'user',content:text},{role:'assistant',content:''}]);
  setSending(true);
  try{
   const response=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({project_id:activeProject,message:text})});
   if(response.status===202){
    const approval=await response.json();
    const reason=approval.approval&&approval.approval.reason?approval.approval.reason:'This request requires approval.';
    setChatError(reason+' Review it in the Approvals panel before execution.');
    setMessages(current=>current.map((m,i)=>i===current.length-1?{...m,content:'MycoMind paused this task because it requires your approval.'}:m));
    setActivityStatus('Waiting for approval');setSending(false);return;
   }
   if(!response.ok){
    const problem=await response.json().catch(()=>({}));
    throw new Error(problem.detail||'The agent request failed.');
   }
   const reader=response.body&&response.body.getReader();
   if(!reader)throw new Error('The server did not return a streaming response.');
   const decoder=new TextDecoder();
   let buffer='';
   let completed=false;
   while(true){
    const chunk=await reader.read();
    if(chunk.done)break;
    buffer+=decoder.decode(chunk.value,{stream:true});
    const frames=buffer.split('\n\n');buffer=frames.pop()||'';
    for(const frame of frames){
     const lines=frame.split('\n');
     const eventLine=lines.find(line=>line.startsWith('event:'));
     const dataLine=lines.find(line=>line.startsWith('data:'));
     if(!dataLine)continue;
     const event=eventLine?eventLine.slice(6).trim():'message';
     let data:any={};
     try{data=JSON.parse(dataLine.slice(5).trim())}catch{continue;}
     if(event==='token'){
      setMessages(current=>{
       const next=current.slice();const i=next.length-1;
       if(i>=0&&next[i].role==='assistant')next[i]={...next[i],content:next[i].content+String(data.text||'')};
       return next;
      });
     }else if(event==='status'){setActivityStatus(String(data.message||'Working…'));}
     else if(event==='activity'){setActivityStatus(String(data.detail||'Working…'));}
     else if(event==='phase'){setActivityStatus('Workflow stage: '+String(data.phase||'working').replaceAll('_',' '));}
     else if(event==='error'){setChatError(String(data.message||'The agent reported an error.'));}
     else if(event==='done'){completed=true;setActivityStatus(data.ok?'Task completed':'Task ended with errors');}
    }
   }
   if(buffer.trim()){
    const dataLine=buffer.split('\n').find(line=>line.startsWith('data:'));
    if(dataLine){try{const data=JSON.parse(dataLine.slice(5).trim());if(data.text)setMessages(current=>{const next=current.slice();const i=next.length-1;if(i>=0&&next[i].role==='assistant')next[i]={...next[i],content:next[i].content+String(data.text)};return next;});}catch{}}
   }
   if(!completed)setActivityStatus('Connection closed');
  }catch(error){
   const detail=error instanceof Error?error.message:'The agent request failed.';
   setChatError(detail);
   setMessages(current=>current.map((m,i)=>i===current.length-1&&m.role==='assistant'&&!m.content?{...m,content:'I could not complete this request. '+detail}:m));
  }finally{setSending(false);}
 };
 const modeNames:Record<Mode,string>={writing:'Writing studio',image:'Image studio',video:'Video studio',development:'Development workspace'};
 const projectTitle=projects.find(p=>p.id===activeProject)?.name;
 return <div className={'app-shell '+(collapsed?'sidebar-collapsed':'')}>
  <aside className="sidebar">
   <button className="brand" onClick={()=>setSection('chat')}><img src="/mycomind-logo.webp" alt=""/><span>myco<span>mind</span></span></button>
   <nav className="primary-nav">
    <button className="nav-item" onClick={()=>{setSection('chat');setActiveProject(null)}}><Plus/><span>New chat</span></button>
    <button className="nav-item" onClick={quickCreateProject}><FolderPlus/><span>New project</span></button>
    <button className={'nav-item '+(section==='projects'?'selected':'')} onClick={()=>setSection('projects')}><AppWindow/><span>Projects</span></button>
    <button className={'nav-item '+(section==='library'?'selected':'')} onClick={()=>setSection('library')}><Library/><span>Library</span></button>
    <button className={'nav-item '+(section==='plugins'?'selected':'')} onClick={()=>setSection('plugins')}><Workflow/><span>Plugins</span></button>
   </nav>
   <div className="sidebar-rule"/>
   <div className="sidebar-heading"><span>PROJECTS</span><button onClick={()=>setCollapsed(v=>!v)} title="Collapse sidebar"><MoreHorizontal/></button></div>
   <div className="project-list">{projects.map(p=><button key={p.id} className={'project-item '+(activeProject===p.id?'active':'')} onClick={()=>{setActiveProject(p.id);setSection('chat')}}><span className="project-glyph">{p.icon}</span><span className="project-copy"><b>{p.name}</b><small>{p.detail}</small></span></button>)}</div>
   <div className="sidebar-bottom"><i className={'status-dot '+apiState}/><span>{apiState==='connected'?'LOCAL ENGINE CONNECTED':apiState==='offline'?'ENGINE OFFLINE':'CONNECTING'}</span><button title="Settings"><Settings2/></button></div>
  </aside>
  <main className="main-area">
   <header className="topbar"><div className="breadcrumb"><span>MYCOMIND</span><ChevronRight/><b>{projectTitle||(section==='chat'?'Workspace':section[0].toUpperCase()+section.slice(1))}</b></div><div className="topbar-actions"><span className={'connection-label '+apiState}><i/>{apiState==='connected'?'Local engine':apiState==='offline'?'Engine offline':'Connecting'}</span><button className="quiet-icon" onClick={()=>setShowInspector(v=>!v)} title="Toggle panels"><PanelRight/></button></div></header>
   {section==='chat'&&<div className="conversation-layout">
    <section className="conversation-column"><div className="conversation-scroll">{messages.length===0?<div className="welcome-block"><div className="welcome-mark"><Sparkles/></div><span className="eyebrow">YOUR WORKSPACE, YOUR TOOLS</span><h1>{projectTitle?'Let’s work on '+projectTitle:'What are we building today?'}</h1><p>Describe what you want to accomplish. MycoMind will select reusable engines, tools and components, then show you what it plans to do before it acts.</p>
     <div className="quick-actions">
      <button onClick={()=>setMode('development')}><Code2/><b>Build an application</b><small>Start from a reusable foundation</small></button>
      <button onClick={()=>setMode('writing')}><FileText/><b>Write or research</b><small>Open a focused writing workspace</small></button>
      <button onClick={()=>setMode('image')}><Image/><b>Create images</b><small>Organize prompts and visual assets</small></button>
      <button onClick={()=>setMode('video')}><Video/><b>Work with video</b><small>Prepare a media editing workspace</small></button>
     </div>
    </div>:<div className="message-list">{messages.map((m,i)=><article key={i} className={'message '+m.role}><span className="message-role">{m.role==='user'?'YOU':'MYCOMIND'}</span><p>{m.content|| (sending?'Working…':'')}</p></article>)}{activityStatus&&<div className="activity-line"><i/>{activityStatus}</div>}</div>}{chatError&&<div className="chat-error">{chatError}</div>}</div>
    <form className="composer-wrap" onSubmit={submit}><textarea value={message} onChange={e=>setMessage(e.target.value)} rows={1} placeholder="Message MycoMind…"/><div className="composer-footer"><span><i className="composer-dot"/>{projectTitle||'No project selected'}</span><div><button type="button" className="composer-attach" title="Add context"><Plus/></button><button className="send-button" type="submit" disabled={!message.trim()||sending} aria-label="Send"><ArrowUp/></button></div></div></form>
    </section>
    {showInspector&&<aside className="workbench-column"><div className="workbench-head"><div><span className="eyebrow">ACTIVE WORKSPACE</span><h2>{modeNames[mode]}</h2></div><button className="quiet-icon" onClick={()=>setShowInspector(false)}><X/></button></div>
     <div className="mode-switcher">{(['writing','image','video','development'] as Mode[]).map(m=><button key={m} className={mode===m?'active':''} onClick={()=>setMode(m)}>{m==='writing'?<FileText/>:m==='image'?<Image/>:m==='video'?<Video/>:<Code2/>}<span>{m}</span></button>)}</div><WorkspaceDock mode={mode}/>
    </aside>}
   </div>}
   {section==='projects'&&<section className="directory-view"><div className="view-heading"><span className="eyebrow">WORKSPACE DIRECTORY</span><h1>Projects</h1><p>Each project gets its own files, tools, conversations and execution context.</p></div><div className="create-project-row"><input value={projectName} onChange={e=>setProjectName(e.target.value)} placeholder="Name your new project…" onKeyDown={e=>e.key==='Enter'&&createProject()}/><button onClick={createProject}><Plus/>Create project</button></div>{projectError&&<p className="form-error">{projectError}</p>}{projects.length===0&&<p className="empty-state">No projects yet. Create your first project above.</p>}<div className="project-grid">{projects.map(p=><button key={p.id} className="project-card" onClick={()=>{setActiveProject(p.id);setSection('chat')}}><span className="project-card-icon">{p.icon}</span><b>{p.name}</b><small>{p.detail}</small><span className="card-open">Open workspace <ChevronRight/></span></button>)}</div></section>}
   {section==='library'&&<section className="directory-view"><div className="view-heading"><span className="eyebrow">REUSABLE INFRASTRUCTURE</span><h1>Library</h1><p>Capabilities are registered once and reused across projects.</p></div><div className="capability-grid">{caps.map(c=><article className="capability-card" key={c.id}><div><span className="capability-group">{c.group}</span><span className={'capability-status '+c.status}>{c.status}</span></div><b>{c.name}</b><p>{c.description}</p><code>{c.id}</code></article>)}</div></section>}
   {section==='plugins'&&<section className="directory-view"><div className="view-heading"><span className="eyebrow">CONNECTED CAPABILITIES</span><h1>Plugins</h1><p>External engines remain isolated behind permission-aware adapters.</p></div><div className="plugin-list">{engines.map(engine=><article className="plugin-row" key={engine.id}><div className="plugin-mark"><Workflow/></div><div className="plugin-info"><b>{engine.name}</b><small>{engine.category}</small><p>{engine.purpose}</p></div><span className={'plugin-status '+engine.status}>{engine.status}</span><button className="quiet-icon" title="Engine details"><MoreHorizontal/></button></article>)}</div></section>}
  </main>
 </div>;
}
