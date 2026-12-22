import { spawn } from 'node:child_process';
import { access, readFile, readdir } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright';
import { getPreview, startPreview, stopPreview } from './preview-manager';
import { sqlite } from './db';

export type Check = { name: string; status: 'passed'|'failed'|'skipped'; durationMs: number; summary: string; output?: string };
export type Verification = { id: string; projectId: string; status: 'verified'|'failed'|'incomplete'; startedAt: string; finishedAt: string; checks: Check[] };
sqlite.exec(`CREATE TABLE IF NOT EXISTS verification_runs (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, status TEXT NOT NULL, started_at TEXT NOT NULL, finished_at TEXT NOT NULL, result_json TEXT NOT NULL)`);

const inside = (root: string, path: string) => resolve(path).startsWith(resolve(root) + sep);
function command(cwd: string, args: string[], timeoutMs = 120000): Promise<{ code: number|null; output: string }> {
  return new Promise((resolvePromise) => {
    const child = spawn('npm', args, { cwd, env: { ...process.env, CI: '1', FORCE_COLOR: '0', BROWSER: 'none' }, stdio: ['ignore','pipe','pipe'] });
    let output = ''; let done = false;
    const finish = (code: number|null) => { if (done) return; done = true; clearTimeout(timer); resolvePromise({ code, output: output.slice(-12000) }); };
    const collect = (chunk: Buffer) => { output = (output + chunk.toString()).slice(-12000); };
    child.stdout?.on('data', collect); child.stderr?.on('data', collect);
    child.once('error', e => { output += e.message; finish(127); });
    child.once('exit', code => finish(code));
    const timer = setTimeout(() => { child.kill('SIGTERM'); output += '\nTimed out.'; finish(124); }, timeoutMs);
  });
}
const taskAction = /\b(build|create|develop|implement|design|add|make|generate|scaffold)\b/i;
const taskStopWords = new Set(['build','create','develop','implement','design','add','make','generate','scaffold','the','a','an','and','or','for','with','from','into','that','this','these','those','new','existing','using','use','make','please','my','our','your','app','application','project','feature','page','screen','tool','system','working','functional','complete','full','end','to','of','in','on','at','by','as','it']);
const sourceExtensions = new Set(['.tsx','.ts','.jsx','.js','.html','.css']);
const starterMarkers = ['your new app','replace this starter with your idea','get started by editing','vite + react + ts'];

async function collectTaskSource(root: string): Promise<string> {
  const chunks: string[] = [];
  let visited = 0;
  async function walk(dir: string, depth: number): Promise<void> {
    if (depth > 5 || visited >= 300) return;
    let entries;
    try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      if (visited >= 300) break;
      if (entry.name.startsWith('.') || ['node_modules','dist','build','coverage','.git'].includes(entry.name)) continue;
      const path = resolve(dir, entry.name);
      if (entry.isDirectory()) { await walk(path, depth + 1); continue; }
      const ext = entry.name.slice(entry.name.lastIndexOf('.')).toLowerCase();
      if (!sourceExtensions.has(ext) || /\.(test|spec)\./i.test(entry.name)) continue;
      visited++;
      try {
        const content = await readFile(path, 'utf8');
        chunks.push(content.slice(0, 120000));
      } catch { /* Ignore unreadable generated or binary files. */ }
    }
  }
  for (const dir of ['src','app','pages','components','public']) await walk(resolve(root, dir), 0);
  try { chunks.push((await readFile(resolve(root, 'index.html'), 'utf8')).slice(0, 30000)); } catch { /* Optional entry point. */ }
  return chunks.join('\n').toLowerCase();
}

export async function evaluateTaskOutcome(projectPath: string, prompt: string): Promise<Check> {
  const started = Date.now();
  if (!taskAction.test(prompt)) return { name: 'task outcome', status: 'skipped', durationMs: Date.now() - started, summary: 'No create/build/implement intent detected; generic project-health checks remain applicable.' };
  const source = await collectTaskSource(projectPath);
  if (!source.trim()) return { name: 'task outcome', status: 'failed', durationMs: Date.now() - started, summary: 'No application source or entry-point content was found to demonstrate the requested outcome.' };
  const marker = starterMarkers.find(value => source.includes(value));
  if (marker) return { name: 'task outcome', status: 'failed', durationMs: Date.now() - started, summary: `Starter scaffold placeholder remains in application source (“${marker}”). Generic build and smoke checks cannot verify that the requested task was completed.` };
  const terms = [...new Set((prompt.toLowerCase().match(/[a-z][a-z0-9-]{3,}/g) || []).filter(word => !taskStopWords.has(word)))].slice(0, 6);
  if (terms.length) {
    const matched = terms.filter(term => source.includes(term));
    const required = Math.min(2, Math.max(1, Math.ceil(terms.length * 0.35)));
    if (matched.length < required) return { name: 'task outcome', status: 'failed', durationMs: Date.now() - started, summary: `Application source does not yet demonstrate the requested outcome. Found ${matched.length}/${required} required task-specific terms (${terms.join(', ')}).` };
    return { name: 'task outcome', status: 'passed', durationMs: Date.now() - started, summary: `Application source contains task-specific evidence (${matched.join(', ')}); no starter placeholder remains.` };
  }
  return { name: 'task outcome', status: 'passed', durationMs: Date.now() - started, summary: 'Application source is present and no starter placeholder remains.' };
}

async function runCheck(checks: Check[], name: string, fn: () => Promise<string>) {
  const start = Date.now();
  try { const summary = await fn(); checks.push({ name, status: 'passed', durationMs: Date.now()-start, summary }); }
  catch (error) { checks.push({ name, status: 'failed', durationMs: Date.now()-start, summary: error instanceof Error ? error.message : String(error) }); throw error; }
}
async function scriptCheck(checks: Check[], cwd: string, scripts: Record<string,string>, script: string, required: boolean) {
  if (!scripts[script]) { checks.push({ name: script, status: required ? 'failed' : 'skipped', durationMs: 0, summary: required ? 'Required npm script is missing.' : 'No script configured.' }); if (required) throw new Error('Required script missing: '+script); return; }
  const start=Date.now(); const result=await command(cwd,['run',script],180000);
  checks.push({ name: script, status: result.code===0?'passed':'failed', durationMs:Date.now()-start, summary:result.code===0?'npm run '+script+' completed.':'npm run '+script+' exited with code '+result.code+'.', output:result.output });
  if(result.code!==0) throw new Error(script+' failed.');
}
export async function verifyProject(project: { id: string; path: string }, projectsRoot: string, taskPrompt?: string): Promise<Verification> {
  const cwd=resolve(project.path);
  if(!inside(projectsRoot,cwd)) throw new Error('Project path is outside the local workspace.');
  const startedAt=new Date().toISOString(); const checks:Check[]=[]; const id=randomUUID();
  let status:Verification['status']='incomplete';
  try {
    await runCheck(checks,'project manifest',async()=>{
      const raw=await readFile(resolve(cwd,'package.json'),'utf8'); const manifest=JSON.parse(raw);
      if(!manifest.name || !manifest.scripts || typeof manifest.scripts!=='object') throw new Error('package.json must define a name and scripts object.');
      return 'Valid package.json for '+manifest.name+'.';
    });
    const manifest=JSON.parse(await readFile(resolve(cwd,'package.json'),'utf8')) as {name:string;scripts:Record<string,string>};
    if (taskPrompt) {
      const taskCheck = await evaluateTaskOutcome(cwd, taskPrompt);
      checks.push(taskCheck);
      if (taskCheck.status === 'failed') throw new Error(taskCheck.summary);
    }
    await runCheck(checks,'dependencies',async()=>{
      try { await access(resolve(cwd,'node_modules')); return 'Dependencies already installed.'; }
      catch {
        const lock=await access(resolve(cwd,'package-lock.json')).then(()=>true).catch(()=>false);
        const result=await command(cwd,lock?['ci','--no-audit','--no-fund']:['install','--no-audit','--no-fund'],240000);
        if(result.code!==0) throw new Error('Dependency install failed: '+result.output.slice(-1800));
        return lock?'npm ci completed.':'npm install completed.';
      }
    });
    await scriptCheck(checks,cwd,manifest.scripts,'typecheck',false);
    await scriptCheck(checks,cwd,manifest.scripts,'test',false);
    await scriptCheck(checks,cwd,manifest.scripts,'build',true);
    await runCheck(checks,'HTTP startup',async()=>{
      const preview=await startPreview(project,projectsRoot);
      const deadline=Date.now()+150000;
      while(Date.now()<deadline) {
        const current=getPreview(project.id);
        if(current.status==='ready' && current.url) {
          const response=await fetch(current.url,{signal:AbortSignal.timeout(5000)});
          if(!response.ok) throw new Error('Preview HTTP returned '+response.status+'.');
          return 'Development server returned HTTP '+response.status+' at '+current.url+'.';
        }
        if(current.status==='failed') throw new Error(current.error||'Preview failed to start.');
        await new Promise(r=>setTimeout(r,300));
      }
      throw new Error('Preview did not become ready before timeout.');
    });
    await runCheck(checks,'browser smoke',async()=>{
      const current=getPreview(project.id); if(current.status!=='ready'||!current.url) throw new Error('No ready preview URL.');
      const browser=await chromium.launch({channel:'chrome',headless:true});
      try {
        const page=await browser.newPage();
        const errors:string[]=[];
        page.on('pageerror',e=>errors.push(e.message));
        const response=await page.goto(current.url,{waitUntil:'networkidle',timeout:30000});
        if(!response || response.status()<200 || response.status()>=400) throw new Error('Browser navigation did not return a successful response.');
        const root=await page.locator('body').innerText({timeout:10000});
        if(!root.trim()) throw new Error('Rendered page body is empty.');
        if(errors.length) throw new Error('Browser runtime errors: '+errors.slice(0,3).join(' | '));
        return 'Chrome loaded the app, rendered visible body text, and reported no uncaught page errors.';
      } finally { await browser.close(); }
    });
    status=checks.some(c=>c.status==='failed')?'failed':'verified';
  } catch { status='failed'; }
  finally { stopPreview(project.id); }
  const finishedAt=new Date().toISOString();
  const result:Verification={id,projectId:project.id,status,startedAt,finishedAt,checks};
  sqlite.prepare('INSERT INTO verification_runs (id,project_id,status,started_at,finished_at,result_json) VALUES (?,?,?,?,?,?)').run(id,project.id,status,startedAt,finishedAt,JSON.stringify(result));
  return result;
}
export function getLatestVerification(projectId:string):Verification|null {
  const row=sqlite.prepare('SELECT result_json FROM verification_runs WHERE project_id=? ORDER BY finished_at DESC LIMIT 1').get(projectId) as {result_json:string}|undefined;
  if(!row) return null;
  try{return JSON.parse(row.result_json) as Verification;}catch{return null;}
}
