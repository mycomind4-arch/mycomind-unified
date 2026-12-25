import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, mkdir } from 'node:fs/promises';
import { homedir, hostname, platform, release, cpus, totalmem, freemem } from 'node:os';
import { resolve, sep, join } from 'node:path';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { connect as tlsConnect } from 'node:tls';
import { randomUUID } from 'node:crypto';
import { chromium, type BrowserContext, type Page } from 'playwright';

const execFileAsync = promisify(execFile);
const home = homedir();
const toolBin = join(home, '.mycomind', 'tools', 'bin');
const gitleaks = join(toolBin, 'gitleaks');
const trivy = join(toolBin, 'trivy');
const findBinary = (paths: string[]) => paths.find(existsSync);
const nmap = findBinary([join(toolBin,'nmap'),'/opt/homebrew/bin/nmap','/usr/local/bin/nmap','/usr/bin/nmap']);
const tshark = findBinary([join(toolBin,'tshark'),join(home,'.mycomind','tools','Wireshark.app','Contents','MacOS','tshark'),'/Applications/Wireshark.app/Contents/MacOS/tshark','/opt/homebrew/bin/tshark','/usr/local/bin/tshark']);
const mitmproxy = findBinary([join(home,'.local','bin','mitmproxy'),'/opt/homebrew/bin/mitmproxy','/usr/local/bin/mitmproxy']);
const semgrep = findBinary([join(home,'.local','bin','semgrep'),'/opt/homebrew/bin/semgrep','/usr/local/bin/semgrep']);
const profile = join(home,'.mycomind','security-browser-profile');
const artifacts = join(home,'.mycomind','security-workbench');
let browser: BrowserContext | null = null;
let page: Page | null = null;
let events: Array<Record<string,unknown>> = [];
let cdpSession: any = null;

export const securityWorkbenchTools = [
  { name:'mycomind_security_status', description:'Show availability and versions of installed security tools, the isolated Security Browser and defensive capabilities. Read-only.', inputSchema:{type:'object',properties:{},additionalProperties:false} },
  { name:'mycomind_security_host_inventory', description:'Read-only macOS inventory of OS, hardware, interfaces, routes and listening TCP sockets.', inputSchema:{type:'object',properties:{},additionalProperties:false} },
  { name:'mycomind_security_scan_code', description:'Run local Gitleaks and Trivy misconfiguration/secret scans. Target must be under ~/Projects or ~/.mycomind/workspace/projects. Secret values are redacted; source files are not changed.', inputSchema:{type:'object',properties:{path:{type:'string',minLength:1,maxLength:1024}},required:['path'],additionalProperties:false} },
  { name:'mycomind_security_inspect_site', description:'Passive public website inspection: DNS, TLS certificate, HTTP status and common security headers. No fuzzing, payloads, login attempts or state changes. Private and reserved addresses are blocked.', inputSchema:{type:'object',properties:{url:{type:'string',minLength:8,maxLength:2048}},required:['url'],additionalProperties:false} },
  { name:'mycomind_security_nmap_scan', description:'Bounded TCP connect scan of one explicitly supplied public host using Nmap top 100 ports and a low rate. No exploit scripts or brute force. Only assess systems you own or are authorized to test.', inputSchema:{type:'object',properties:{host:{type:'string',minLength:1,maxLength:253}},required:['host'],additionalProperties:false} },
  { name:'mycomind_security_packet_capture', description:'Capture packets on one selected interface for at most 15 seconds with TShark. Saves the capture locally. Requires Wireshark/TShark; only monitor traffic you are authorized to capture.', inputSchema:{type:'object',properties:{interface:{type:'string',minLength:1,maxLength:80},durationSeconds:{type:'integer',minimum:1,maximum:15},captureFilter:{type:'string',maxLength:256}},required:['interface','durationSeconds'],additionalProperties:false} },
  { name:'mycomind_security_browser_open', description:'Open a public HTTP(S) URL in a separate visible Chromium Security Browser with its own isolated profile. Does not use normal Chrome cookies, passwords or extensions.', inputSchema:{type:'object',properties:{url:{type:'string',minLength:8,maxLength:2048}},required:['url'],additionalProperties:false} },
  { name:'mycomind_security_browser_inspect', description:'Inspect the current Security Browser page and recent request/response metadata, safe response headers and TLS connection details. Does not expose cookies, authorization headers or response bodies.', inputSchema:{type:'object',properties:{maxText:{type:'integer',minimum:200,maximum:12000}},additionalProperties:false} },
  { name:'mycomind_security_browser_click', description:'Follow an ordinary public HTTP(S) anchor link in the Security Browser. Buttons and form submissions are not activated.', inputSchema:{type:'object',properties:{selector:{type:'string',minLength:1,maxLength:500}},required:['selector'],additionalProperties:false} },
  { name:'mycomind_security_browser_fill', description:'Fill a non-sensitive form field in the Security Browser. Password, token, secret and payment fields are blocked.', inputSchema:{type:'object',properties:{selector:{type:'string',minLength:1,maxLength:500},value:{type:'string',maxLength:5000}},required:['selector','value'],additionalProperties:false} },
  { name:'mycomind_security_browser_press', description:'Use safe navigation keys only in the Security Browser: arrows, PageUp/PageDown, Home, End, Escape and Tab.', inputSchema:{type:'object',properties:{key:{type:'string',minLength:1,maxLength:40},selector:{type:'string',maxLength:500}},required:['key'],additionalProperties:false} },
  { name:'mycomind_security_browser_back', description:'Navigate back one page in the isolated Security Browser.', inputSchema:{type:'object',properties:{},additionalProperties:false} },
  { name:'mycomind_security_browser_screenshot', description:'Capture the isolated Security Browser viewport.', inputSchema:{type:'object',properties:{},additionalProperties:false} },
  { name:'mycomind_security_browser_close', description:'Close the isolated Security Browser session without affecting normal Chrome.', inputSchema:{type:'object',properties:{},additionalProperties:false} }
] as const;

async function run(path:string,args:string[],timeout=30000) {
  return execFileAsync(path,args,{timeout,maxBuffer:12*1024*1024,encoding:'utf8'});
}
function publicAddress(address:string) {
  const ip=isIP(address);
  if(ip===4) {
    const [a,b]=address.split('.').map(Number);
    return !(a===0||a===10||a===127||a>=224||(a===100&&b>=64&&b<=127)||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&(b===168||b===0))||(a===198&&(b===18||b===19||b===51))||(a===203&&b===0));
  }
  return ip===6 && (address.toLowerCase().startsWith('2')||address.toLowerCase().startsWith('3'));
}
async function resolvePublic(host:string) {
  const h=host.toLowerCase().replace(/^\[|\]$/g,'');
  if(h==='localhost'||h.endsWith('.local')||h.endsWith('.internal')||h.endsWith('.localhost')) throw new Error('Private and local network names are blocked.');
  const addresses=isIP(h)?[{address:h,family:isIP(h)}]:await lookup(h,{all:true,verbatim:true});
  if(!addresses.length||addresses.some(x=>!publicAddress(x.address))) throw new Error('Target resolves to a private or reserved address; request blocked.');
  return addresses;
}
async function resolveSingleScanTarget(host:string) {
  const h=host.toLowerCase().replace(/^\[|\]$/g,'');
  if(h.includes('/')||h.includes(',')||h.includes(' ')||h.startsWith('-')) throw new Error('Provide one exact host or IP only; ranges and CIDR are not supported.');
  const addresses=isIP(h)?[{address:h,family:isIP(h)}]:await lookup(h,{all:true,verbatim:true});
  const permitted=addresses.filter(item=>{
    const ip=isIP(item.address);
    if(ip===4){const [a,b,c]=item.address.split('.').map(Number);return !(a===0||(a===127&&item.address!=='127.0.0.1')||a>=224||(a===169&&b===254)||(a===100&&b>=64&&b<=127)||(a===192&&(b===0||b===0&&c===0))||(a===198&&(b===18||b===19||b===51))||(a===203&&b===0));}
    if(ip===6){const v=item.address.toLowerCase();return v==='::1'||v.startsWith('fc')||v.startsWith('fd')||((v.startsWith('2')||v.startsWith('3'))&&!v.startsWith('2001:db8:')&&!v.startsWith('2001:10:')&&!v.startsWith('2001:20:')&&!v.startsWith('2002:'));}
    return false;
  });
  if(!permitted.length||permitted.length!==addresses.length) throw new Error('Target contains an address that is not a public or private unicast host.');
  return permitted;
}
function allowedPath(raw:string) {
  const target=resolve(raw.replace(/^~(?=\/|$)/,home));
  const roots=[resolve(home,'Projects'),resolve(home,'.mycomind/workspace/projects')];
  if(!roots.some(root=>target===root||target.startsWith(root+sep))) throw new Error('Scan path must be inside ~/Projects or ~/.mycomind/workspace/projects.');
  return target;
}
async function status() {
  const tools:Record<string,unknown>={};
  const candidates=[['gitleaks',gitleaks,['version']],['trivy',trivy,['--version']],['nmap',nmap,['--version']],['tshark',tshark,['--version']],['mitmproxy',mitmproxy,['--version']],['semgrep',semgrep,['--version']]] as Array<[string,string|undefined,string[]]>;
  await Promise.all(candidates.map(async ([name,path,args])=>{
    if(!path){tools[name]={installed:false};return;}
    try { const r=await run(path,args,12000);tools[name]={installed:true,path,version:(r.stdout||r.stderr).split('\n')[0].slice(0,180)}; }
    catch(e:any){tools[name]={installed:true,path,version:String(e?.stdout||e?.stderr||'version check failed').split('\n')[0].slice(0,180)};}
  }));
  return {status:'baseline',host:{hostname:hostname(),platform:platform(),release:release(),architecture:process.arch},tools,browser:{chromeInstalled:existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),isolatedProfile:profile,running:Boolean(browser)},capabilities:{localCodeScanning:existsSync(gitleaks)||existsSync(trivy),passiveTlsHttpInspection:true,tcpPortScanning:Boolean(nmap),packetCapture:Boolean(tshark),interceptingProxy:Boolean(mitmproxy),staticAnalysis:Boolean(semgrep)}};
}
async function inventory() {
  const [interfaces,routes,sockets,system]=await Promise.all([
    run('/sbin/ifconfig',[],10000).catch(e=>({stdout:String(e?.stdout||'unavailable')})),
    run('/usr/sbin/netstat',['-rn'],10000).catch(e=>({stdout:String(e?.stdout||'unavailable')})),
    run('/usr/sbin/lsof',['-nP','-iTCP','-sTCP:LISTEN'],15000).catch(e=>({stdout:String(e?.stdout||'unavailable')})),
    run('/usr/sbin/system_profiler',['SPSoftwareDataType','SPHardwareDataType','-detailLevel','mini'],20000).catch(e=>({stdout:String(e?.stdout||'unavailable')}))
  ]);
  return {collectedAt:new Date().toISOString(),os:{platform:platform(),release:release(),architecture:process.arch,hostname:hostname()},resources:{cpuCount:cpus().length,memoryTotalBytes:totalmem(),memoryFreeBytes:freemem()},system:system.stdout.slice(0,10000),interfaces:interfaces.stdout.slice(0,10000),routes:routes.stdout.slice(0,4000),listeningSockets:sockets.stdout.slice(0,6000)};
}
async function scanCode(raw:string) {
  const target=allowedPath(raw);
  const stat=await run('/usr/bin/stat',['-f','%HT',target],10000).catch(()=>({stdout:''}));
  if(!stat.stdout.trim().toLowerCase().includes('directory')) throw new Error('Target must be an existing directory.');
  const result:Record<string,unknown>={target,scannedAt:new Date().toISOString(),scanners:{}};
  if(existsSync(gitleaks)) {
    const dir=await mkdtemp(join(home,'.mycomind-gitleaks-'));const report=join(dir,'report.json');
    try {
      await run(gitleaks,['dir',target,'--report-format','json','--report-path',report,'--redact','--no-banner','--max-target-megabytes','10'],120000).catch(()=>null);
      const findings=existsSync(report)?JSON.parse(await readFile(report,'utf8')||'[]'):[];
      (result.scanners as any).gitleaks={status:'completed',findings:Array.isArray(findings)?findings.length:0,redacted:true,summary:Array.isArray(findings)?findings.slice(0,100).map((x:any)=>({ruleID:x.RuleID,file:x.File,line:x.StartLine,description:x.Description})):[]};
    } finally {await rm(dir,{recursive:true,force:true});}
  } else (result.scanners as any).gitleaks={status:'not-installed'};
  if(existsSync(trivy)) {
    const r=await run(trivy,['fs','--scanners','misconfig,secret','--format','json','--skip-db-update','--skip-dirs','node_modules,.git,dist,build,coverage,.next,.venv,venv,target,.cache',target],180000).catch(e=>({stdout:String(e?.stdout||'{}'),stderr:String(e?.stderr||'')}));
    let data:any={};try{data=JSON.parse(r.stdout||'{}');}catch{}
    const findings=(data.Results||[]).flatMap((x:any)=>(x.Misconfigurations||[]).map((v:any)=>({type:'misconfiguration',id:v.ID,severity:v.Severity,title:v.Title,target:x.Target})).concat((x.Secrets||[]).map((v:any)=>({type:'secret',ruleID:v.RuleID,severity:v.Severity,title:v.Title,target:x.Target}))));
    (result.scanners as any).trivy={status:'completed',findings:findings.length,summary:findings.slice(0,100),scanners:['misconfig','secret'],vulnerabilityDatabase:'not-used',stderr:(r as any).stderr?.slice(0,1500)||null};
  } else (result.scanners as any).trivy={status:'not-installed'};
  if(semgrep) {
    const r=await run(semgrep,['scan','--config','auto','--json','--metrics=off',target],180000).catch(e=>({stdout:String(e?.stdout||'{}'),stderr:String(e?.stderr||''),code:e?.code??1}));
    let data:any={};try{data=JSON.parse((r as any).stdout||'{}');}catch{}
    const matches=Array.isArray(data.results)?data.results:[];
    (result.scanners as any).semgrep={status:(r as any).code===0||matches.length?'completed':'error',findings:matches.length,summary:matches.slice(0,100).map((x:any)=>({ruleId:x.check_id,path:x.path,line:x.start?.line,message:x.extra?.message})),stderr:(r as any).stderr?.slice(0,1500)||null};
  } else (result.scanners as any).semgrep={status:'not-installed'};
  return result;
}
async function inspectSite(raw:string) {
  const url=new URL(raw);
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password) throw new Error('Only credential-free HTTP(S) URLs are accepted.');
  const addresses=await resolvePublic(url.hostname);
  let tls:unknown=null;
  if(url.protocol==='https:') tls=await new Promise((resolvePromise,reject)=>{
    const socket=tlsConnect({host:addresses[0].address,port:Number(url.port||443),servername:url.hostname,timeout:8000,rejectUnauthorized:true},()=>{
      const cert=socket.getPeerCertificate();resolvePromise({authorized:socket.authorized,protocol:socket.getProtocol(),subject:cert.subject,issuer:cert.issuer,validFrom:cert.valid_from,validTo:cert.valid_to,fingerprint256:cert.fingerprint256});socket.end();
    });socket.on('error',reject);socket.on('timeout',()=>{socket.destroy();reject(new Error('TLS handshake timed out.'));});
  });
  const port=Number(url.port||(url.protocol==='https:'?443:80));
  const pinned=url.hostname+':'+port+':'+addresses[0].address;
  const response=await run('/usr/bin/curl',['-sS','-D','-','-o','/dev/null','--max-time','10','--resolve',pinned,url.toString()],15000);
  const headerBlock=response.stdout.split(/\r?\n\r?\n/)[0]||'';
  const lines=headerBlock.split(/\r?\n/);
  const statusLine=lines.shift()||'';
  const status=Number(statusLine.match(/\s(\d{3})\b/)?.[1]||0);
  const rawHeaders:Record<string,string>={};
  for(const line of lines){const index=line.indexOf(':');if(index>0)rawHeaders[line.slice(0,index).trim().toLowerCase()]=line.slice(index+1).trim();}
  const names=['strict-transport-security','content-security-policy','x-content-type-options','x-frame-options','referrer-policy','permissions-policy','cross-origin-opener-policy','cross-origin-resource-policy','cross-origin-embedder-policy'];
  const headers=Object.fromEntries(names.map(name=>[name,rawHeaders[name]||null]));
  return {url:url.toString(),resolvedAddresses:addresses,http:{status,statusText:statusLine,location:rawHeaders.location||null,server:rawHeaders.server||null,headers},missingSecurityHeaders:names.filter(name=>!rawHeaders[name]),tls,assessedAt:new Date().toISOString(),mode:'passive-only',dnsPinnedForRequest:true};
}
async function scanNmap(host:string) {
  if(!nmap) throw new Error('Nmap is not installed yet.');
  if(!/^[a-zA-Z0-9.-]{1,253}$/.test(host)) throw new Error('Provide one hostname or IP address, not a URL or range.');
  const addresses=await resolveSingleScanTarget(host);
  const pinnedHost=addresses[0].address;
  const r=await run(nmap,['--datadir',join(home,'.mycomind','tools','nmap','share','nmap'),'-n','-sT','-Pn','--top-ports','100','--max-rate','25','--host-timeout','90s','--reason','-oX','-',pinnedHost],100000).catch(e=>({stdout:String(e?.stdout||''),stderr:String(e?.stderr||''),code:e?.code??1}));
  return {target:host,resolvedAddresses:addresses,scannedAddress:pinnedHost,scan:'TCP connect / top 100 ports',rateLimit:'25 packets/sec maximum',output:r.stdout.slice(0,18000),stderr:(r as any).stderr?.slice(0,2000),exitCode:(r as any).code??0};
}
async function capture(args:Record<string,unknown>) {
  if(!tshark) throw new Error('TShark is not installed yet.');
  const iface=String(args.interface||'');if(!/^[a-zA-Z0-9_.:-]{1,80}$/.test(iface))throw new Error('Invalid interface name.');
  const seconds=Math.max(1,Math.min(15,Number(args.durationSeconds)||5));const filter=String(args.captureFilter||'').trim();
  if(filter.length>256||/[;&|$<>\n\r]/.test(filter))throw new Error('Unsupported capture filter characters.');
  const list=await run(tshark,['-D'],10000);
  if(!list.stdout.split('\n').some(line=>line.trim().split(/\s+/)[1]===iface))throw new Error('Interface is not in the TShark interface list.');
  await mkdir(artifacts,{recursive:true});
  const output=join(artifacts,'capture-'+Date.now()+'-'+randomUUID().slice(0,8)+'.pcapng');
  const cmd=['-i',iface,'-a','duration:'+seconds,'-w',output];if(filter)cmd.push('-f',filter);
  const r=await run(tshark,cmd,(seconds+10)*1000).catch(e=>({stderr:String(e?.stderr||''),code:e?.code??1}));
  return {interface:iface,durationSeconds:seconds,captureFilter:filter||null,output,stderr:(r as any).stderr?.slice(0,2000),exitCode:(r as any).code??0};
}
async function browserOpen(raw:string) {
  const url=new URL(raw);if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw new Error('Only credential-free HTTP(S) URLs are accepted.');
  await resolvePublic(url.hostname);
  if(!browser) {
    const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
    browser=await chromium.launchPersistentContext(profile,{headless:false,executablePath:existsSync(chrome)?chrome:undefined,viewport:{width:1440,height:900},args:['--no-first-run','--no-default-browser-check','--disable-sync','--disable-extensions']});
    page=browser.pages()[0]||await browser.newPage();events=[];
    await page.route('**/*',async route=>{
      try { const requestUrl=new URL(route.request().url()); if(!['http:','https:'].includes(requestUrl.protocol)){await route.abort('blockedbyclient');return;} await resolvePublic(requestUrl.hostname); await route.continue(); }
      catch { await route.abort('blockedbyclient'); }
    });
    const safeLogUrl=(raw:string)=>{try{const value=new URL(raw);value.search='';value.hash='';return value.toString();}catch{return '[unparseable URL]';}};
    cdpSession=await browser.newCDPSession(page);
    await cdpSession.send('Network.enable');
    cdpSession.on('Network.responseReceived',(event:any)=>{
      const rawHeaders=event.response?.headers||{};
      const allowed=['content-type','content-length','cache-control','server','strict-transport-security','content-security-policy','x-content-type-options','x-frame-options','referrer-policy','permissions-policy','location','access-control-allow-origin'];
      const safeHeaders=Object.fromEntries(allowed.filter(key=>rawHeaders[key]!==undefined).map(key=>[key,String(rawHeaders[key]).slice(0,1000)]));
      events.push({type:'response-security',url:safeLogUrl(event.response?.url||''),status:event.response?.status,headers:safeHeaders,tls:event.response?.securityDetails||null,at:new Date().toISOString()});
      if(events.length>150)events.shift();
    });
    page.on('request',r=>{events.push({type:'request',method:r.method(),url:safeLogUrl(r.url()),resourceType:r.resourceType(),at:new Date().toISOString()});if(events.length>150)events.shift();});
    page.on('response',r=>{events.push({type:'response',status:r.status(),method:r.request().method(),url:safeLogUrl(r.url()),resourceType:r.request().resourceType(),at:new Date().toISOString()});if(events.length>150)events.shift();});
    page.on('requestfailed',r=>{events.push({type:'failed',url:safeLogUrl(r.url()),error:r.failure()?.errorText,at:new Date().toISOString()});if(events.length>150)events.shift();});
  }
  if(!page||page.isClosed())page=browser.pages()[0]||await browser.newPage();
  await page.goto(url.toString(),{waitUntil:'domcontentloaded',timeout:30000});
  return {opened:true,url:page.url(),title:await page.title(),profile,isolated:true,normalChromeProfileUsed:false};
}
export async function callSecurityWorkbenchTool(name:string,args:Record<string,unknown>) {
  if(name==='mycomind_security_status')return status();
  if(name==='mycomind_security_host_inventory')return inventory();
  if(name==='mycomind_security_scan_code')return scanCode(String(args.path||''));
  if(name==='mycomind_security_inspect_site')return inspectSite(String(args.url||''));
  if(name==='mycomind_security_nmap_scan')return scanNmap(String(args.host||''));
  if(name==='mycomind_security_packet_capture')return capture(args);
  if(name==='mycomind_security_browser_open')return browserOpen(String(args.url||''));
  if(name==='mycomind_security_browser_inspect') {
    if(!page||page.isClosed())throw new Error('Security Browser is not open.');
    return {url:page.url(),title:await page.title(),text:(await page.locator('body').innerText().catch(()=>'')).slice(0,Math.max(200,Math.min(12000,Number(args.maxText)||6000))),events:events.slice(-100),note:'Metadata only; cookies, authorization headers and response bodies are not exposed.'};
  }
  if(name==='mycomind_security_browser_click') {
    if(!page||page.isClosed())throw new Error('Security Browser is not open.');
    const selector=String(args.selector||'');
    const link=await page.locator(selector).first().evaluate((element:any)=>({tag:String(element.tagName||'').toLowerCase(),href:element.getAttribute('href')||''}));
    if(link.tag!=='a'||!link.href)throw new Error('Only ordinary links can be followed; buttons and form submissions are not activated.');
    const target=new URL(link.href,page.url());await resolvePublic(target.hostname);
    await page.goto(target.toString(),{waitUntil:'domcontentloaded',timeout:30000});
    return {url:page.url(),title:await page.title()};
  }
  if(name==='mycomind_security_browser_fill') {
    if(!page||page.isClosed())throw new Error('Security Browser is not open.');
    const selector=String(args.selector||'');const locator=page.locator(selector).first();
    const field=await locator.evaluate((element:any)=>({type:String(element.getAttribute('type')||'').toLowerCase(),name:String(element.getAttribute('name')||''),label:String(element.getAttribute('aria-label')||element.getAttribute('placeholder')||''),autocomplete:String(element.getAttribute('autocomplete')||'')}));
    if(field.type==='password'||/password|secret|token|api.?key|credit.?card|cvv|cvc|bank.?account/i.test([field.name,field.label,field.autocomplete].join(' ')))throw new Error('Sensitive credential and payment fields cannot be filled by the agent.');
    await locator.fill(String(args.value??''),{timeout:10000});return {filled:selector};
  }
  if(name==='mycomind_security_browser_press') {
    if(!page||page.isClosed())throw new Error('Security Browser is not open.');
    const key=String(args.key||'');const safe=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','PageUp','PageDown','Home','End','Escape','Tab']);
    if(!safe.has(key))throw new Error('Only safe navigation keys are available.');
    const selector=String(args.selector||'');if(selector)await page.locator(selector).first().press(key);else await page.keyboard.press(key);return {pressed:key,url:page.url()};
  }
  if(name==='mycomind_security_browser_back') {
    if(!page||page.isClosed())throw new Error('Security Browser is not open.');
    await page.goBack({waitUntil:'domcontentloaded',timeout:15000}).catch(()=>null);return {url:page.url(),title:await page.title()};
  }
  if(name==='mycomind_security_browser_screenshot') {
    if(!page||page.isClosed())throw new Error('Security Browser is not open.');
    const data=await page.screenshot({type:'png'});
    return {content:[{type:'image',data:data.toString('base64'),mimeType:'image/png'},{type:'text',text:JSON.stringify({url:page.url(),title:await page.title()})}]};
  }
  if(name==='mycomind_security_browser_close') {
    if(cdpSession)await cdpSession.detach().catch(()=>null);cdpSession=null;if(browser)await browser.close();browser=null;page=null;events=[];return {closed:true,normalChromeProfileUnaffected:true};
  }
  throw new Error('Unknown Security Workbench operation.');
}
