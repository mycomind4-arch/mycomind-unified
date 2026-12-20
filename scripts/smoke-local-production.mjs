import { spawn } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const home = await mkdtemp(join(tmpdir(), 'mycomind-smoke-'));
const ui = 'http://127.0.0.1:5377';
const env = { ...process.env, MYCOMIND_HOME: home, MYCOMIND_DB_PATH: join(home,'db.sqlite'), MYCOMIND_APPROVAL_DB: join(home,'approvals.sqlite'), MYCOMIND_DATA_DIR: join(home,'data'), MYCOMIND_PUBLIC_DIR: join(home,'public'), MYCOMIND_PROJECT_PATH: join(home,'tools'), MYCOMIND_PROJECTS_ROOT: join(home,'projects'), PORT:'4493', MYCOMIND_API_PORT:'4493', MYCOMIND_WEB_PORT:'5377' };
const sleep = ms => new Promise(r => setTimeout(r,ms));
let child;
async function start() {
  child = spawn('bash',['scripts/start-local-production.sh'],{env,stdio:'ignore',detached:true});
  for(let i=0;i<60;i++){try {if((await fetch(ui+'/health')).ok) return;} catch {} await sleep(500);}
  throw Error('Production preview did not become healthy');
}
async function stop(){
  if(!child) return;
  try {process.kill(-child.pid,'SIGTERM');} catch {}
  await new Promise(r=>{if(child.exitCode!==null)r();else {child.once('exit',r);setTimeout(r,5000).unref();}});
  child=null;
}
try {
  await start();
  const response=await fetch(ui+'/api/continuity/memories',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({scopeType:'global',memoryType:'decision',title:'Production smoke sentinel',content:'Persistent local release verification sentinel',confidence:'confirmed',source:'owner_confirmed'})});
  assert.equal(response.status,201);
  const id=(await response.json()).memory.id;
  await stop();
  await start();
  const found=await (await fetch(ui+'/api/continuity/memories?q=sentinel')).json();
  assert(found.memories.some(m=>m.id===id),'Memory missing after restart');
  const browser=await chromium.launch({executablePath:process.env.MYCOMIND_CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--no-first-run','--no-default-browser-check']});
  try {
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(ui,{waitUntil:'networkidle'});
    assert(await page.locator('#root').innerText().then(t=>t.trim().length>0),'Empty UI');
    assert.equal(await page.evaluate(async()=> (await fetch('/api/continuity/status')).status),200);
    assert.deepEqual(errors,[]);
    console.log('PASS: restart persistence, browser render, same-origin API');
  } finally {await browser.close();}
} finally {await stop(); console.log('Temporary test data:',home);}
