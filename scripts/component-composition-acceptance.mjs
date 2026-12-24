import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { existsSync } from 'node:fs';
import { mkdir, rm, symlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
const repo=process.cwd(),projects=join(repo,'workspace/projects'),project=join(projects,'.component-composition-'+Date.now());
const home=join('/tmp','mycomind-component-home-'+Date.now());
const client=new Client({name:'component-composition-acceptance',version:'1.0.0'});
const transport=new StdioClientTransport({command:process.execPath,args:['--import','tsx','apps/server/src/providers/mycomind-library-mcp.ts'],env:{...process.env,MYCOMIND_PROJECT_PATH:project,MYCOMIND_PROJECTS_ROOT:projects,MYCOMIND_LIBRARY_ROOT:repo,MYCOMIND_LIBRARY_INDEX:join(repo,'packages/component-foundry/library-index.json'),MYCOMIND_HOME:home},stderr:'pipe'});
const txt=r=>{assert(!r.isError,r.content?.map(x=>x.text).join('\n'));return r.content.filter(x=>x.type==='text').map(x=>x.text).join('\n')};
const run=(cmd,args,cwd)=>{const r=spawnSync(cmd,args,{cwd,encoding:'utf8',timeout:180000});if(r.status!==0)throw new Error(r.stdout+'\n'+r.stderr);return r.stdout};
let vite,browser;
try{
 await mkdir(project,{recursive:true});await client.connect(transport);
 const discovered=(await client.listTools()).tools.map(tool=>tool.name);
 for(const name of ['mycomind_library_search','mycomind_library_list','mycomind_library_inspect','mycomind_library_read_file','mycomind_library_stage']) assert(discovered.includes(name));
 const catalog=JSON.parse(txt(await client.callTool({name:'mycomind_library_list',arguments:{limit:200}})));
 assert(catalog.count>=50);
 const acquired=JSON.parse(txt(await client.callTool({name:'mycomind_library_search',arguments:{query:'Document Intelligence Engine',limit:10}})));
 const documentEngine=acquired.items.find(item=>item.name==='@mycomind/document-intelligence-engine');
 assert(documentEngine,'Expected the extracted document intelligence engine to be discoverable by natural-language name.');
 assert.equal(documentEngine.license_status,'MIT');
 const documentInspection=JSON.parse(txt(await client.callTool({name:'mycomind_library_inspect',arguments:{item:'@mycomind/document-intelligence-engine'}})));
 assert(documentInspection.files['LICENSE-MAILMYPDF']);assert(documentInspection.files['UPSTREAM-NOTICES.md']);
 const documentStage=JSON.parse(txt(await client.callTool({name:'mycomind_library_stage',arguments:{item:'@mycomind/document-intelligence-engine'}})));
 assert(documentStage.staged&&documentStage.executed===false);
 assert(existsSync(join(project,documentStage.destination,'LICENSE-MAILMYPDF')));
 assert(existsSync(join(project,documentStage.destination,'UPSTREAM-NOTICES.md')));
 const promptEngineSearch=JSON.parse(txt(await client.callTool({name:'mycomind_library_search',arguments:{query:'Prompt Pack Engine',limit:10}})));
 assert(promptEngineSearch.items.some(item=>item.name==='@mycomind/prompt-pack-engine'&&item.license_status==='internal-only'));
 const promptEngineStage=JSON.parse(txt(await client.callTool({name:'mycomind_library_stage',arguments:{item:'@mycomind/prompt-pack-engine'}})));
 assert(promptEngineStage.staged&&promptEngineStage.internalOnly===true);
 assert(existsSync(join(project,promptEngineStage.destination,'INTERNAL-SOURCE-NOTICE.md')));
 const mediaEngineSearch=JSON.parse(txt(await client.callTool({name:'mycomind_library_search',arguments:{query:'Media Download Engine',limit:10}})));
 assert(mediaEngineSearch.items.some(item=>item.name==='@mycomind/media-download-engine'));
 for (const [query,name] of [['Document Security Engine','@mycomind/document-security-engine'],['Document Packet Engine','@mycomind/document-packet-engine'],['Book Studio','@mycomind/book-studio']]) {
  const result=JSON.parse(txt(await client.callTool({name:'mycomind_library_search',arguments:{query,limit:10}})));
  assert(result.items.some(item=>item.name===name),`Expected ${name} to be discoverable.`);
 }
 console.log('PASS: all six newly surfaced Prompt Pack/document/media/book packages are discoverable; MIT upstream notices are inspectable and preserved during staging.');
 const incompatible=JSON.parse(txt(await client.callTool({name:'mycomind_library_search',arguments:{query:'Advanced Data Grid',limit:10}})));
 const advancedGrid=incompatible.items.find(item=>item.name==='Advanced Data Grid');
 assert(advancedGrid,'Expected the incompatible advanced grid source reference to be discoverable.');
 assert.equal(advancedGrid.status,'source-reference');
 assert.match(advancedGrid.runtime,/React 19.*Tailwind CSS v4/i);
 const compatible=JSON.parse(txt(await client.callTool({name:'mycomind_library_search',arguments:{query:'DataTable',limit:10}})));
 const fallback=compatible.items.find(item=>item.name==='DataTable');
 assert(fallback,'Expected a compatible first-party DataTable fallback.');
 assert.equal(fallback.package,'@mycomind/ui-components');
 assert.match(fallback.runtime,/React 18.2\+/);
 assert.equal(fallback.status,'copied-and-ready');
 const fallbackInspection=JSON.parse(txt(await client.callTool({name:'mycomind_library_inspect',arguments:{item:'DataTable'}})));
 assert(fallbackInspection.files['LICENSE']);
 const fallbackSource=txt(await client.callTool({name:'mycomind_library_read_file',arguments:{item:'DataTable',file:'src/components/data-table.tsx'}}));
 assert.match(fallbackSource,/export (?:function|const) DataTable/);
 const fallbackStage=JSON.parse(txt(await client.callTool({name:'mycomind_library_stage',arguments:{item:'DataTable'}})));
 assert(fallbackStage.staged && fallbackStage.executed===false);
 console.log('PASS C08: rejected the React 19/Tailwind v4 source-reference grid as a drop-in; inspected and staged the compatible React 18.2+ first-party DataTable fallback instead.');
 const search=JSON.parse(txt(await client.callTool({name:'mycomind_library_search',arguments:{query:'Button',limit:10}})));
 const match=search.items.find(item=>item.name==='Button');
 assert.equal(match.package,'@mycomind/ui-components');assert.equal(match.runtime,'React 18.2+');assert.equal(match.license,'MIT');
 const inspection=JSON.parse(txt(await client.callTool({name:'mycomind_library_inspect',arguments:{item:'Button'}})));
 assert(inspection.files['LICENSE']);assert(inspection.files['package.json'].includes('@mycomind/ui-components'));
 const buttonSource=txt(await client.callTool({name:'mycomind_library_read_file',arguments:{item:'Button',file:'src/components/primitives.tsx'}}));
 assert(buttonSource.includes('export function Button')&&buttonSource.includes('aria-busy'));
 let traversalRejected=false;try{await client.callTool({name:'mycomind_library_read_file',arguments:{item:'Button',file:'../package.json'}})}catch{traversalRejected=true}assert(traversalRejected);
 const ui=JSON.parse(txt(await client.callTool({name:'mycomind_library_stage',arguments:{item:'Button'}})));
 const duplicate=JSON.parse(txt(await client.callTool({name:'mycomind_library_stage',arguments:{item:'Button'}})));
 assert.equal(duplicate.alreadyStaged,true);
 const ev=JSON.parse(txt(await client.callTool({name:'mycomind_library_stage',arguments:{item:'EvidenceExhibitCard'}})));
 assert(ui.staged&&ev.staged);
 const uiDir=join(project,ui.destination),evDir=join(project,ev.destination);
 await symlink(join(repo,'node_modules'),join(project,'node_modules'),'dir');
 run('npm',['run','build','--prefix',uiDir],repo);run('npm',['run','build','--prefix',evDir],repo);
 const source=[
 'import * as React from "react";','import {createRoot} from "react-dom/client";',
 'import {Button,Card,CardHeader,CardTitle,CardContent,StatCard,StepProgress} from "@mycomind/ui-components";',
 'import {EvidenceExhibitCard,EvidenceTimeline} from "@mycomind/legal-evidence-components";',
 'import "@mycomind/ui-components/styles.css";','import "@mycomind/legal-evidence-components/styles.css";',
 'function App(){const [count,setCount]=React.useState(0);return <main style={{maxWidth:900,margin:"40px auto",padding:24,fontFamily:"system-ui"}}><h1>Library Composition Acceptance</h1><section style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:16}}><StatCard label="Reusable components" value="7" detail="Loaded from staged packages"/><Card><CardHeader><CardTitle>Interactive library button</CardTitle></CardHeader><CardContent><p data-testid="click-count">Clicked {count} times</p><Button data-testid="library-button" onClick={()=>setCount(n=>n+1)}>Increment</Button></CardContent></Card></section><StepProgress activeIndex={1} steps={[{id:"a",title:"Discover"},{id:"b",title:"Inspect"},{id:"c",title:"Build"}]}/><h2>Evidence package component</h2><EvidenceExhibitCard item={{id:"EX-001",title:"Verified source record",description:"Rendered by the staged legal-evidence package.",source:"Acceptance fixture",status:"observed",tags:["library","reused"]}}/><EvidenceTimeline events={[{id:"1",title:"Source imported",date:"2026-12-20"},{id:"2",title:"Component composed",date:"2026-12-21"}]}/></main>}','createRoot(document.getElementById("root")!).render(<App/>);'
 ].join('\n');
 await mkdir(join(project,'src'),{recursive:true});
 await writeFile(join(project,'index.html'),'<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Component test</title></head><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>');
 await writeFile(join(project,'src/main.tsx'),source);
 const config='import {defineConfig} from "vite";import {resolve} from "node:path";export default defineConfig({resolve:{alias:{"@mycomind/ui-components/styles.css":resolve('+JSON.stringify(uiDir)+',"src/styles.css"),"@mycomind/legal-evidence-components/styles.css":resolve('+JSON.stringify(evDir)+',"src/styles.css"),"@mycomind/ui-components":resolve('+JSON.stringify(uiDir)+',"dist/index.js"),"@mycomind/legal-evidence-components":resolve('+JSON.stringify(evDir)+',"dist/index.js")}}});';
 await writeFile(join(project,'vite.config.ts'),config);
 const tsconfig={compilerOptions:{target:'ES2022',lib:['ES2022','DOM','DOM.Iterable'],module:'ESNext',skipLibCheck:true,moduleResolution:'Bundler',verbatimModuleSyntax:true,noEmit:true,jsx:'react-jsx',strict:true,baseUrl:'.',paths:{'@mycomind/ui-components':[ui.destination+'/dist/index.d.ts'],'@mycomind/legal-evidence-components':[ev.destination+'/dist/index.d.ts']}},include:['src']};
 await writeFile(join(project,'tsconfig.json'),JSON.stringify(tsconfig,null,2));
 run(process.execPath,[join(repo,'node_modules/typescript/bin/tsc'),'-p',join(project,'tsconfig.json')],repo);
 console.log('PASS T05-T09: library catalog/search/inspect/read/stage, license and source verification, traversal rejection, and idempotent staging. Catalog items: '+catalog.count+'; staged UI files: '+ui.files+'.');
 console.log('PASS C03: Generated React app typechecked against actual staged package declarations.');
 const port=5391;vite=spawn(join(repo,'node_modules/.bin/vite'),['--config',join(project,'vite.config.ts'),'--host','127.0.0.1','--port',String(port),'--strictPort'],{cwd:project,stdio:'ignore'});
 let ready=false;for(let i=0;i<80;i++){if(vite.exitCode!==null)throw new Error('Vite exited early');try{if((await fetch('http://127.0.0.1:'+port)).ok){ready=true;break}}catch{}await delay(250)}assert(ready);
 run(join(repo,'node_modules/.bin/vite'),['build','--config',join(project,'vite.config.ts')],project);
 console.log('PASS C03: Production build succeeded with both staged packages.');
 const configuredBrowser=process.env.MYCOMIND_BROWSER_EXECUTABLE,macChrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
 const executablePath=configuredBrowser||(existsSync(macChrome)?macChrome:undefined);
 browser=await chromium.launch({... (executablePath?{executablePath}:{}),headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+port,{waitUntil:'networkidle'});
 await page.getByTestId('library-button').click();await page.getByTestId('library-button').click();
 assert.equal(await page.getByTestId('click-count').innerText(),'Clicked 2 times');
 assert.equal(await page.getByText('Verified source record').count(),1);
 assert.equal(await page.getByText('Source imported').count(),1);assert.equal(await page.getByText('Component composed').count(),1);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth),false);
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth),false);
 assert.deepEqual(errors,[]);
 console.log('PASS C04/C05: Chrome rendered library Button/Card/StatCard/StepProgress and EvidenceExhibitCard/EvidenceTimeline; click state changed twice; no runtime errors or desktop/mobile overflow.');
}finally{
 if(browser)await browser.close().catch(()=>{});if(vite&&vite.exitCode===null){vite.kill('SIGTERM');await delay(250)}
 await client.close().catch(()=>{});await transport.close().catch(()=>{});
 await rm(project,{recursive:true,force:true});await rm(home,{recursive:true,force:true});
}
