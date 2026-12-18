import { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowRight, BarChart3, BookOpen, Check, ChevronRight, Compass, Globe2, Megaphone, PenLine, RefreshCw, Search, Sparkles, Target, TrendingUp, Users, WandSparkles } from 'lucide-react';

type Brief = {
  product: string;
  audience: string;
  market: string;
  offer: string;
  goal: string;
  budget: string;
  assets: string;
  competitors: string;
};
type Profile = { brief?: Brief; strategy?: string; updatedAt?: string };
type Props = { projectId: string; projectName: string; model: string; connected: boolean; onOpenPlugins: () => void };
const emptyBrief: Brief = { product: '', audience: '', market: 'United States', offer: '', goal: 'Acquire paying customers', budget: 'Organic-first / $0 initial spend', assets: '', competitors: '' };
const modules = [
  { title: 'Market intelligence', detail: 'Customer needs, category trends and competitor positioning', icon: Compass, status: 'Foundation' },
  { title: 'SEO intelligence', detail: 'Search intent, keyword clusters and content opportunities', icon: Search, status: 'Next' },
  { title: 'Content factory', detail: 'Articles, landing pages, social posts and email campaigns', icon: PenLine, status: 'Next' },
  { title: 'Campaign operations', detail: 'Campaign briefs, calendars, approvals and publishing', icon: Megaphone, status: 'Planned' },
  { title: 'Lead generation', detail: 'Lead capture, qualification and customer journeys', icon: Users, status: 'Planned' },
  { title: 'Growth analytics', detail: 'Conversions, acquisition cost and revenue attribution', icon: BarChart3, status: 'Planned' },
];
export function MarketingWorkspace({ projectId, projectName, model, connected, onOpenPlugins }: Props) {
  const [brief, setBrief] = useState<Brief>(emptyBrief);
  const [strategy, setStrategy] = useState('');
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('Build the marketing foundation for this project.');
  const [tab, setTab] = useState<'overview'|'strategy'|'systems'>('overview');
  const [lastSaved, setLastSaved] = useState<string|null>(null);
  const filled = useMemo(() => [brief.product, brief.audience, brief.market, brief.goal].filter(x => x.trim()).length, [brief]);
  useEffect(() => {
    let active = true;
    fetch('/api/marketing/profile?projectId=' + encodeURIComponent(projectId)).then(r => r.json()).then(data => {
      if (!active || !data.profile) return;
      setBrief({ ...emptyBrief, ...(data.profile.brief || {}) });
      setStrategy(data.profile.strategy || '');
      setLastSaved(data.profile.updatedAt || null);
    }).catch(() => { if (active) setNotice('Marketing storage is unavailable. Check that the local API is running.'); });
    return () => { active = false; };
  }, [projectId]);
  async function saveBrief() {
    setSaving(true);
    try {
      const r = await fetch('/api/marketing/profile', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ projectId, brief, strategy }) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Could not save marketing brief.');
      setLastSaved(data.profile.updatedAt);
      setNotice('Marketing brief saved locally.');
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not save marketing brief.'); }
    finally { setSaving(false); }
  }
  async function generateStrategy() {
    if (!brief.product.trim() || !brief.audience.trim()) { setNotice('Add a product or service and a target audience first.'); setTab('strategy'); return; }
    if (!connected) { setNotice('Connect OpenRouter to generate a strategy. Your brief can still be saved locally.'); onOpenPlugins(); return; }
    setBusy(true); setNotice('Building a practical, evidence-conscious growth strategy…');
    try {
      const r = await fetch('/api/marketing/strategy', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ projectId, model, brief }) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Strategy generation failed.');
      setStrategy(data.strategy);
      setLastSaved(data.profile?.updatedAt || null);
      setTab('strategy');
      setNotice('Strategy generated and saved to this project’s local marketing workspace.');
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Strategy generation failed.'); }
    finally { setBusy(false); }
  }
  return <div className="marketing-page">
    <header className="marketing-header">
      <div><div className="marketing-eyebrow"><Sparkles size={13}/> MYCOMIND GROWTH ENGINE</div><h1>Marketing intelligence</h1><p>Research the opportunity. Build the message. Create demand. Measure what works.</p><div className="marketing-scope"><span className="marketing-live-dot"/>{projectName} <span>·</span> Local workspace</div></div>
      <div className="marketing-header-actions"><span className={'marketing-provider '+(connected?'connected':'')}>{connected?'AI connected':'AI not connected'}</span><button className="marketing-quiet-button" onClick={()=>{setBrief(emptyBrief);setStrategy('');setNotice('Brief reset in this view. Save to replace the stored version.');}} title="Reset form"><RefreshCw size={14}/></button></div>
    </header>
    <nav className="marketing-tabs" aria-label="Marketing workspace sections">
      {(['overview','strategy','systems'] as const).map(item=><button key={item} className={tab===item?'active':''} onClick={()=>setTab(item)}>{item==='overview'?'Overview':item==='strategy'?'Strategy studio':'Growth systems'}</button>)}
    </nav>
    {tab==='overview' && <>
      <section className="marketing-hero">
        <div className="marketing-hero-copy"><div className="marketing-kicker">FROM IDEA TO CUSTOMER ACQUISITION</div><h2>Make every project<br/><span>market-ready.</span></h2><p>Give MycoMind the product, customer and objective. It will turn that context into a focused growth plan you can refine and execute.</p><button className="marketing-primary" onClick={()=>setTab('strategy')}>Build a strategy <ArrowRight size={15}/></button></div>
        <div className="marketing-orbit"><div className="marketing-orbit-ring ring-one"/><div className="marketing-orbit-ring ring-two"/><div className="marketing-orbit-core"><Megaphone size={29}/></div><span className="orbit-node node-a"><Target size={15}/></span><span className="orbit-node node-b"><Search size={15}/></span><span className="orbit-node node-c"><TrendingUp size={15}/></span></div>
      </section>
      <div className="marketing-section-heading"><div><span>CAPABILITY MAP</span><h2>One connected growth system</h2></div><small>Modular · Project-aware · Approval-led</small></div>
      <div className="marketing-module-grid">{modules.map((module,index)=>{const Icon=module.icon;return <article className="marketing-module" key={module.title}><div className="marketing-module-top"><span className="marketing-module-icon"><Icon size={17}/></span><span className={'marketing-module-status '+(index===0?'active':'')}>{module.status}</span></div><h3>{module.title}</h3><p>{module.detail}</p><ChevronRight size={15} className="marketing-module-arrow"/></article>})}</div>
      <section className="marketing-bottom-strip"><div><Activity size={17}/><span><b>First milestone</b><small>Save a project brief and generate its first acquisition strategy.</small></span></div><button onClick={()=>setTab('strategy')}>Open strategy studio <ArrowRight size={14}/></button></section>
    </>}
    {tab==='strategy' && <div className="marketing-strategy-layout">
      <section className="marketing-panel marketing-brief-panel">
        <div className="marketing-panel-heading"><div><span>01 / BUSINESS CONTEXT</span><h2>Define the opportunity</h2><p>Give the engine enough context to produce a useful plan.</p></div><span className="marketing-completion">{filled}/4 essentials</span></div>
        <label>Product or service<input value={brief.product} onChange={e=>setBrief({...brief,product:e.target.value})} placeholder="What are we marketing?"/></label>
        <label>Ideal customer<input value={brief.audience} onChange={e=>setBrief({...brief,audience:e.target.value})} placeholder="Who has the problem and buys the solution?"/></label>
        <label>Target market / geography<input value={brief.market} onChange={e=>setBrief({...brief,market:e.target.value})} placeholder="United States, California, global…"/></label>
        <label>Primary offer<input value={brief.offer} onChange={e=>setBrief({...brief,offer:e.target.value})} placeholder="Pricing, free trial, service package, lead magnet…"/></label>
        <label>Primary growth objective<select value={brief.goal} onChange={e=>setBrief({...brief,goal:e.target.value})}><option>Acquire paying customers</option><option>Generate qualified leads</option><option>Increase website traffic</option><option>Launch a new product</option><option>Grow an email audience</option><option>Improve conversions and retention</option></select></label>
        <label>Budget and constraints<input value={brief.budget} onChange={e=>setBrief({...brief,budget:e.target.value})} placeholder="Budget, time, tools or other constraints"/></label>
        <label>Existing assets<textarea rows={3} value={brief.assets} onChange={e=>setBrief({...brief,assets:e.target.value})} placeholder="Website, email list, social accounts, existing content, customer data…"/></label>
        <label>Known competitors<textarea rows={2} value={brief.competitors} onChange={e=>setBrief({...brief,competitors:e.target.value})} placeholder="Competitors or alternatives (optional)"/></label>
        <div className="marketing-form-actions"><button className="marketing-secondary" onClick={saveBrief} disabled={saving}>{saving?'Saving…':<><Check size={14}/> Save brief</>}</button><button className="marketing-primary" onClick={generateStrategy} disabled={busy}>{busy?'Generating…':<><WandSparkles size={14}/> Generate growth strategy</>}</button></div>
        <small className="marketing-privacy-note">Briefs and generated strategies are stored in your local MycoMind database. No campaigns are published and no advertising spend is initiated.</small>
      </section>
      <section className="marketing-panel marketing-output-panel">
        <div className="marketing-panel-heading"><div><span>02 / GROWTH BLUEPRINT</span><h2>Strategy workspace</h2><p>AI-generated recommendations appear here for review.</p></div></div>
        {strategy?<div className="marketing-strategy-output">{strategy}</div>:<div className="marketing-empty-output"><div><BookOpen size={22}/></div><h3>Your growth blueprint starts here</h3><p>Complete the brief and generate a strategy. The output will prioritize the customer, positioning, acquisition channels, content, conversion path and measurable next steps.</p><button onClick={generateStrategy} disabled={busy||!connected}><Sparkles size={14}/> Generate strategy</button>{!connected&&<small>Connect an AI provider in Plugins to enable generation.</small>}</div>}
        {lastSaved&&<small className="marketing-saved-at">Last saved {new Date(lastSaved).toLocaleString()}</small>}
      </section>
    </div>}
    {tab==='systems' && <><div className="marketing-section-heading"><div><span>BUILD ROADMAP</span><h2>Growth systems</h2></div><small>Capabilities are added as independently testable modules.</small></div><div className="marketing-systems-list">{modules.map((module,index)=>{const Icon=module.icon;return <article key={module.title}><span className="marketing-system-number">0{index+1}</span><span className="marketing-system-icon"><Icon size={17}/></span><div><b>{module.title}</b><small>{module.detail}</small></div><span className={'marketing-module-status '+(index===0?'active':'')}>{index===0?'Available':'Roadmap'}</span></article>})}</div><div className="marketing-roadmap-note"><Globe2 size={17}/><p>External research, SEO data, social publishing, email delivery and ad accounts will be connected through reviewed providers. MycoMind will not invent market metrics or publish content without approval.</p></div></>}
    <footer className="marketing-footer"><span>{notice}</span><span>{model ? 'Model: '+model : 'Choose a model in the main composer'}</span></footer>
  </div>;
}
