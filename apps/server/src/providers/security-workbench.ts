import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, mkdir } from 'node:fs/promises';
import { homedir, hostname, platform, release, cpus, totalmem, freemem } from 'node:os';
import { resolve, sep, join } from 'node:path';
import { isIP } from 'node:net';
import { connect as tlsConnect } from 'node:tls';
import { randomUUID } from 'node:crypto';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { requireSecurityAuthorization, recordSecurityExecution, latestSecurityExecution } from './security-authorization';

const execFileAsync = promisify(execFile);
const home = homedir();
const toolBin = join(home, '.mycomind', 'tools', 'bin');
const gitleaks = join(toolBin, 'gitleaks');
const trivy = join(toolBin, 'trivy');
const grype = join(toolBin, 'grype');
const nuclei = join(toolBin, 'nuclei');
const lynis = join(home, '.mycomind', 'tools', 'lynis', 'lynis');
const testssl = join(home, '.mycomind', 'tools', 'testssl.sh', 'testssl.sh');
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
  { name:'mycomind_security_inspect_site', description:'Passive inspection of an explicitly authorized lab IP and port: TLS certificate, HTTP status and common security headers. IP literals only; no DNS, redirects, fuzzing, payloads, login attempts or state changes.', inputSchema:{type:'object',properties:{url:{type:'string',minLength:8,maxLength:2048}},required:['url'],additionalProperties:false} },
  { name:'mycomind_security_nmap_scan', description:'Bounded TCP connect scan of explicitly approved IP-literal lab ports only. Requires persisted owner approval for each exact port and active scanning. No CIDR, DNS, exploit scripts or brute force.', inputSchema:{type:'object',properties:{host:{type:'string',minLength:1,maxLength:45},ports:{type:'array',items:{type:'integer',minimum:1,maximum:65535},minItems:1,maxItems:20}},required:['host','ports'],additionalProperties:false} },
  { name:'mycomind_security_testssl_scan', description:'Run non-destructive TLS protocol, certificate and HTTP security-header checks against one exact authorized lab IP and port. Requires persisted active-scan approval; no hostname or redirect following.', inputSchema:{type:'object',properties:{host:{type:'string',minLength:1,maxLength:45},port:{type:'integer',minimum:1,maximum:65535}},required:['host','port'],additionalProperties:false} },
  { name:'mycomind_security_dependency_scan', description:'Run a local Grype software-vulnerability scan against an approved project directory using only the already-cached vulnerability database. Never downloads or updates vulnerability data.', inputSchema:{type:'object',properties:{path:{type:'string',minLength:1,maxLength:1024}},required:['path'],additionalProperties:false} },
  { name:'mycomind_security_host_audit', description:'Run a non-privileged, read-only Lynis audit of the local macOS host. No network scanning, privilege escalation, or uploads.', inputSchema:{type:'object',properties:{},additionalProperties:false} },
  { name:'mycomind_security_packet_capture', description:'Currently disabled. Packet capture always rejects until a separate interface-specific owner approval workflow is implemented.', inputSchema:{type:'object',properties:{interface:{type:'string',minLength:1,maxLength:80},durationSeconds:{type:'integer',minimum:1,maximum:15},captureFilter:{type:'string',maxLength:256}},required:['interface','durationSeconds'],additionalProperties:false} },
  { name:'mycomind_security_browser_open', description:'Open an explicitly authorized IP-literal lab URL in a separate visible Chromium Security Browser. Hostnames, unapproved ports, cross-scope redirects and DNS-based destinations are blocked.', inputSchema:{type:'object',properties:{url:{type:'string',minLength:8,maxLength:2048}},required:['url'],additionalProperties:false} },
  { name:'mycomind_security_browser_inspect', description:'Inspect the current Security Browser page and recent request/response metadata, safe response headers and TLS connection details. Does not expose cookies, authorization headers or response bodies.', inputSchema:{type:'object',properties:{maxText:{type:'integer',minimum:200,maximum:12000}},additionalProperties:false} },
  { name:'mycomind_security_browser_click', description:'Follow an ordinary anchor link only when its IP-literal host and port are already authorized in the isolated lab. Cross-scope redirects, hostnames and form submissions are blocked.', inputSchema:{type:'object',properties:{selector:{type:'string',minLength:1,maxLength:500}},required:['selector'],additionalProperties:false} },
  { name:'mycomind_security_browser_fill', description:'Fill a non-sensitive form field in the Security Browser. Password, token, secret and payment fields are blocked.', inputSchema:{type:'object',properties:{selector:{type:'string',minLength:1,maxLength:500},value:{type:'string',maxLength:5000}},required:['selector','value'],additionalProperties:false} },
  { name:'mycomind_security_browser_press', description:'Use safe navigation keys only in the Security Browser: arrows, PageUp/PageDown, Home, End, Escape and Tab.', inputSchema:{type:'object',properties:{key:{type:'string',minLength:1,maxLength:40},selector:{type:'string',maxLength:500}},required:['key'],additionalProperties:false} },
  { name:'mycomind_security_browser_back', description:'Navigate back one page in the isolated Security Browser.', inputSchema:{type:'object',properties:{},additionalProperties:false} },
  { name:'mycomind_security_browser_screenshot', description:'Capture the isolated Security Browser viewport.', inputSchema:{type:'object',properties:{},additionalProperties:false} },
  { name:'mycomind_security_browser_close', description:'Close the isolated Security Browser session without affecting normal Chrome.', inputSchema:{type:'object',properties:{},additionalProperties:false} }
] as const;

async function run(path:string,args:string[],timeout=30000) {
  return execFileAsync(path,args,{timeout,maxBuffer:12*1024*1024,encoding:'utf8'});
}
async function runWithEnv(path:string,args:string[],timeout=30000,extraEnv:NodeJS.ProcessEnv={}) {
  return execFileAsync(path,args,{timeout,maxBuffer:24*1024*1024,encoding:'utf8',env:{...process.env,...extraEnv}});
}
function resolveSingleScanTarget(host:string) {
  if(isIP(host)!==4) throw new Error('Provide one exact IPv4 address; DNS names and ranges are blocked.');
  return [{address:host,family:4}];
}
function versionSummary(output:string) {
  const lines=output.split('\n').map(line=>line.replace(/\x1b\[[0-9;]*m/g,'').trim()).filter(Boolean);
  return lines.find(line=>/version\s*[:v]?/i.test(line)||/\bv\d+\.\d+/i.test(line))||lines[0]||'version check failed';
}
function allowedPath(raw:string) {
  const target=resolve(raw.replace(/^~(?=\/|$)/,home));
  const roots=[resolve(home,'Projects'),resolve(home,'.mycomind/workspace/projects')];
  if(!roots.some(root=>target===root||target.startsWith(root+sep))) throw new Error('Scan path must be inside ~/Projects or ~/.mycomind/workspace/projects.');
  return target;
}
async function status() {
  const tools:Record<string,unknown>={};
  const candidates=[['gitleaks',gitleaks,['version']],['trivy',trivy,['--version']],['nmap',nmap,['--version']],['tshark',tshark,['--version']],['grype',grype,['version']],['nuclei',nuclei,['-version']],['lynis',lynis,['--version']],['testssl.sh',testssl,['--version']],['mitmproxy',mitmproxy,['--version']],['semgrep',semgrep,['--version']]] as Array<[string,string|undefined,string[]]>;
  await Promise.all(candidates.map(async ([name,path,args])=>{
    if(!path||!existsSync(path)){tools[name]={installed:false,integrated:false,versionVerified:false,executionTest:'not-applicable'};return;}
    try {
      const r=name==='lynis'
        ? await execFileAsync(path,args,{cwd:join(home,'.mycomind','tools','lynis'),timeout:12000,maxBuffer:12*1024*1024,encoding:'utf8'})
        : await run(path,args,['testssl.sh','tshark'].includes(name)?30000:12000);
      const toolKey=name==='testssl.sh'?'testssl':name;
      const last=latestSecurityExecution(toolKey);
      tools[name]={installed:true,path,version:versionSummary(r.stdout||r.stderr).slice(0,180),integrated:!['nuclei','tshark'].includes(name),versionVerified:true,executionTest:last?.status||'not-run',lastExecutionAt:last?.started_at||null};
    } catch(e:any){const toolKey=name==='testssl.sh'?'testssl':name;const last=latestSecurityExecution(toolKey);tools[name]={installed:true,path,version:versionSummary(String(e?.stdout||e?.stderr||'version check failed')).slice(0,180),integrated:!['nuclei','tshark'].includes(name),versionVerified:false,executionTest:last?.status||'not-run',lastExecutionAt:last?.started_at||null};}
  }));
  return {status:'baseline',host:{hostname:hostname(),platform:platform(),release:release(),architecture:process.arch},tools,browser:{chromeInstalled:existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),isolatedProfile:profile,running:Boolean(browser)},capabilities:{localCodeScanning:existsSync(gitleaks)||existsSync(trivy),dependencyVulnerabilityScannerInstalled:Boolean(grype),dependencyVulnerabilityDatabaseReady:false,passiveTlsHttpInspection:true,activeTlsAssessment:Boolean(testssl),localHostAudit:Boolean(lynis),tcpPortScanning:Boolean(nmap),authorizationEnforced:true,packetCapture:false,packetCaptureBinaryInstalled:Boolean(tshark),interceptingProxy:Boolean(mitmproxy),staticAnalysis:Boolean(semgrep),nucleiBinary:Boolean(nuclei),nucleiTemplatesAvailable:false}};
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
    let executionError:string|null=null;
    try {
      await run(gitleaks,['dir',target,'--report-format','json','--report-path',report,'--redact','--no-banner','--max-target-megabytes','10'],120000).catch((error:any)=>{executionError=String(error?.stderr||error?.message||'Gitleaks execution failed.').slice(0,1500);});
      const reportExists=existsSync(report);
      const findings=reportExists?JSON.parse(await readFile(report,'utf8')||'[]'):[];
      (result.scanners as any).gitleaks={status:reportExists?'completed':'failed',findings:Array.isArray(findings)?findings.length:null,redacted:true,summary:Array.isArray(findings)?findings.slice(0,100).map((x:any)=>({ruleID:x.RuleID,file:x.File,line:x.StartLine,description:x.Description})):[],error:reportExists?null:executionError||'Gitleaks did not produce a report.'};
      recordSecurityExecution({tool:'gitleaks',target,status:reportExists?'succeeded':'failed',detail:{findings:reportExists&&Array.isArray(findings)?findings.length:null,error:reportExists?null:executionError}});
    } finally {await rm(dir,{recursive:true,force:true});}
  } else (result.scanners as any).gitleaks={status:'not-installed',findings:null};
  if(existsSync(trivy)) {
    let executionError:string|null=null;
    let stdout='';let stderr='';
    try { const scan=await run(trivy,['fs','--scanners','misconfig,secret','--format','json','--skip-db-update','--skip-dirs','node_modules,.git,dist,build,coverage,.next,.venv,venv,target,.cache,third_party,docs,workspace,assets,books,security-lab/evidence',target],180000);stdout=scan.stdout;stderr=scan.stderr; }
    catch(error:any){stdout=String(error?.stdout||'');stderr=String(error?.stderr||error?.message||'Trivy execution failed.');executionError=stderr.slice(0,1500);}
    let data:any={};try{data=JSON.parse(stdout||'{}');}catch{}
    const findings=(data.Results||[]).flatMap((x:any)=>(x.Misconfigurations||[]).map((v:any)=>({type:'misconfiguration',id:v.ID,severity:v.Severity,title:v.Title,target:x.Target})).concat((x.Secrets||[]).map((v:any)=>({type:'secret',ruleID:v.RuleID,severity:v.Severity,title:v.Title,target:x.Target}))));
    (result.scanners as any).trivy={status:executionError?'failed':'completed',findings:executionError?null:findings.length,summary:findings.slice(0,100),scanners:['misconfig','secret'],vulnerabilityDatabase:'not-used',stderr:stderr.slice(0,1500)||null,error:executionError};
    recordSecurityExecution({tool:'trivy',target,status:executionError?'failed':'succeeded',detail:{findings:executionError?null:findings.length,error:executionError}});
  } else (result.scanners as any).trivy={status:'not-installed',findings:null};
  if(semgrep) {
    let executionError:string|null=null;let stdout='';let stderr='';let exitCode=0;
    try {const scan=await run(semgrep,['scan','--config','auto','--json','--metrics=off',target],180000);stdout=scan.stdout;stderr=scan.stderr;}
    catch(error:any){stdout=String(error?.stdout||'');stderr=String(error?.stderr||error?.message||'Semgrep execution failed.');exitCode=error?.code??1;executionError=stderr.slice(0,1500);}
    let data:any={};try{data=JSON.parse(stdout||'{}');}catch{}
    const matches=Array.isArray(data.results)?data.results:[];
    (result.scanners as any).semgrep={status:executionError?'failed':'completed',findings:executionError?null:matches.length,summary:matches.slice(0,100).map((x:any)=>({ruleId:x.check_id,path:x.path,line:x.start?.line,message:x.extra?.message})),stderr:stderr.slice(0,1500)||null,error:executionError,exitCode};
    recordSecurityExecution({tool:'semgrep',target,status:executionError?'failed':'succeeded',detail:{findings:executionError?null:matches.length,error:executionError}});
  } else (result.scanners as any).semgrep={status:'not-installed',findings:null};
  return result;
}
async function scanGrype(raw:string) {
  const target=allowedPath(raw);
  if(!grype) return {status:'not-installed',target,findings:null};
  const env={GRYPE_DB_AUTO_UPDATE:'false'};
  const db=await runWithEnv(grype,['db','status'],15000,env).catch((error:any)=>({stdout:String(error?.stdout||''),stderr:String(error?.stderr||error?.message||'Grype database status failed.')}));
  const dbText=(db.stdout+'\n'+db.stderr).slice(0,3000);
  if(!/Status:\s+valid/i.test(dbText)) {
    recordSecurityExecution({tool:'grype',target,status:'blocked',detail:{reason:'Local vulnerability database is missing or invalid; no network update was attempted.'}});
    return {status:'unavailable',target,findings:null,reason:'Local Grype vulnerability database is missing or invalid. Database download was intentionally not attempted.',databaseStatus:dbText};
  }
  recordSecurityExecution({tool:'grype',target,status:'started',detail:{database:'cached-only'}});
  let stdout='';let stderr='';let executionError:string|null=null;
  try { const result=await runWithEnv(grype,['dir:'+target,'--output','json'],120000,env);stdout=result.stdout;stderr=result.stderr; }
  catch(error:any){stdout=String(error?.stdout||'');stderr=String(error?.stderr||error?.message||'Grype scan failed.');executionError=stderr.slice(0,2000);}
  let data:any={};try{data=JSON.parse(stdout||'{}');}catch{}
  const matches=Array.isArray(data.matches)?data.matches:[];
  const status=executionError?'failed':'succeeded';
  recordSecurityExecution({tool:'grype',target,status,detail:{findings:executionError?null:matches.length,error:executionError}});
  return {status:executionError?'failed':'completed',target,findings:executionError?null:matches.length,summary:matches.slice(0,100).map((item:any)=>({id:item.vulnerability?.id,severity:item.vulnerability?.severity,package:item.artifact?.name,version:item.artifact?.version,fixedIn:item.vulnerability?.fix?.versions?.[0],description:item.vulnerability?.description?.slice(0,500)})),database:'cached-only',error:executionError,stderr:stderr.slice(0,1500)||null};
}

async function hostAudit() {
  if(!existsSync(lynis)) throw new Error('Lynis is not installed.');
  await mkdir(artifacts,{recursive:true});
  const dir=await mkdtemp(join(artifacts,'lynis-audit-'));
  const logFile=join(dir,'lynis.log');const reportFile=join(dir,'lynis-report.dat');
  recordSecurityExecution({tool:'lynis',target:'localhost',status:'started',detail:{mode:'non-privileged / pentest'}});
  let stdout='';let stderr='';let executionError:string|null=null;
  try {
    const result=await execFileAsync(lynis,['audit','system','--pentest','--quick','--no-colors','--log-file',logFile,'--report-file',reportFile],{cwd:join(home,'.mycomind','tools','lynis'),timeout:240000,maxBuffer:12*1024*1024,encoding:'utf8'});
    stdout=result.stdout;stderr=result.stderr;
  } catch(error:any) { stdout=String(error?.stdout||'');stderr=String(error?.stderr||error?.message||'Lynis audit failed.');executionError=stderr.slice(0,2000); }
  const report=existsSync(reportFile)?await readFile(reportFile,'utf8').catch(()=> ''):'';
  const values=report.split('\n').filter(line=>/^(hardening_index|warning|suggestion|tests|plugins|lynis_version)\[?/.test(line)).slice(0,300);
  const warnings=values.filter(line=>line.startsWith('warning'));
  const suggestions=values.filter(line=>line.startsWith('suggestion'));
  const auditStatus=executionError?(existsSync(reportFile)?'partial':'failed'):'completed';
  recordSecurityExecution({tool:'lynis',target:'localhost',status:auditStatus==='completed'?'succeeded':auditStatus==='partial'?'partial':'failed',detail:{warningCount:warnings.length,suggestionCount:suggestions.length,error:executionError}});
  return {status:auditStatus,mode:'non-privileged / pentest',privilege:'unprivileged user',reportPath:reportFile,logPath:logFile,hardeningIndex:values.find(line=>line.startsWith('hardening_index'))||null,warningCount:warnings.length,suggestionCount:suggestions.length,findings:values,stdout:stdout.slice(-5000),stderr:stderr.slice(0,2000),error:executionError};
}

async function testTls(host:string, rawPort:unknown) {
  if(!testssl) throw new Error('testssl.sh is not installed.');
  if(isIP(host)!==4) throw new Error('Provide one exact IPv4 address; hostnames and DNS-based destinations are blocked.');
  const port=Number(rawPort);
  if(!Number.isInteger(port)||port<1||port>65535) throw new Error('Provide one valid TCP port.');
  const authorization=requireSecurityAuthorization(host,port,'testssl',true);
  await mkdir(artifacts,{recursive:true});
  const output=join(artifacts,'testssl-'+Date.now()+'-'+randomUUID().slice(0,8)+'.json');
  recordSecurityExecution({authorizationId:authorization.id,tool:'testssl',target:host+':'+port,status:'started',detail:{checks:['protocols','server-defaults','headers'],timeoutSeconds:authorization.maxDurationSeconds}});
  let stdout='';let stderr='';let executionError:string|null=null;let exitCode=0;
  try {
    const result=await run(testssl,['--quiet','--warnings','off','--connect-timeout','5','--color','0','--protocols','--server-defaults','--headers','--jsonfile-pretty',output,host+':'+port],(authorization.maxDurationSeconds+10)*1000);
    stdout=result.stdout;stderr=result.stderr;
  } catch(error:any) { stdout=String(error?.stdout||'');stderr=String(error?.stderr||error?.message||'testssl.sh failed.');exitCode=error?.code??1;executionError=stderr.slice(0,2000); }
  let data:any=null;if(existsSync(output)){try{data=JSON.parse(await readFile(output,'utf8'));}catch{}}
  const status=executionError?'failed':'succeeded';
  recordSecurityExecution({authorizationId:authorization.id,tool:'testssl',target:host+':'+port,status,detail:{output,exitCode,error:executionError}});
  return {status:executionError?'failed':'completed',target:host+':'+port,outputPath:output,json:data,stdout:stdout.slice(0,5000),stderr:stderr.slice(0,2000),exitCode,error:executionError,authorizationId:authorization.id};
}

async function inspectSite(raw:string) {
  const url=new URL(raw);
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password) throw new Error('Only credential-free HTTP(S) URLs are accepted.');
  if(isIP(url.hostname)!==4) throw new Error('Only IP-literal lab targets are accepted; DNS names and rebinding-prone destinations are blocked.');
  const port=Number(url.port||(url.protocol==='https:'?443:80));
  const authorization=requireSecurityAuthorization(url.hostname,port,'site',false);
  const addresses=[{address:url.hostname,family:4}];
  let tls:unknown=null;
  if(url.protocol==='https:') tls=await new Promise((resolvePromise,reject)=>{
    const socket=tlsConnect({host:addresses[0].address,port:Number(url.port||443),servername:url.hostname,timeout:8000,rejectUnauthorized:false},()=>{
      const cert=socket.getPeerCertificate();resolvePromise({authorized:socket.authorized,protocol:socket.getProtocol(),subject:cert.subject,issuer:cert.issuer,validFrom:cert.valid_from,validTo:cert.valid_to,fingerprint256:cert.fingerprint256});socket.end();
    });socket.on('error',reject);socket.on('timeout',()=>{socket.destroy();reject(new Error('TLS handshake timed out.'));});
  });
  const response=await run('/usr/bin/curl',['-k','-sS','-D','-','-o','/dev/null','--noproxy','*','--max-time','10',url.toString()],15000);
  const headerBlock=response.stdout.split(/\r?\n\r?\n/)[0]||'';
  const lines=headerBlock.split(/\r?\n/);
  const statusLine=lines.shift()||'';
  const status=Number(statusLine.match(/\s(\d{3})\b/)?.[1]||0);
  const rawHeaders:Record<string,string>={};
  for(const line of lines){const index=line.indexOf(':');if(index>0)rawHeaders[line.slice(0,index).trim().toLowerCase()]=line.slice(index+1).trim();}
  const names=['strict-transport-security','content-security-policy','x-content-type-options','x-frame-options','referrer-policy','permissions-policy','cross-origin-opener-policy','cross-origin-resource-policy','cross-origin-embedder-policy'];
  const headers=Object.fromEntries(names.map(name=>[name,rawHeaders[name]||null]));
  recordSecurityExecution({authorizationId:authorization.id,tool:'site',target:url.host,status:'succeeded',detail:{httpStatus:status,missingSecurityHeaders:names.filter(name=>!rawHeaders[name])}});
  return {url:url.toString(),resolvedAddresses:addresses,http:{status,statusText:statusLine,location:rawHeaders.location||null,server:rawHeaders.server||null,headers},missingSecurityHeaders:names.filter(name=>!rawHeaders[name]),tls,assessedAt:new Date().toISOString(),mode:'passive-only',dnsPinnedForRequest:true,authorizationId:authorization.id};
}
async function scanNmap(host:string, rawPorts:unknown) {
  if(!nmap) throw new Error('Nmap is not installed yet.');
  if(isIP(host)!==4) throw new Error('Provide one exact IPv4 address; hostnames, URLs and ranges are blocked.');
  const ports=Array.isArray(rawPorts)?[...new Set(rawPorts.map(Number))]:[];
  if(!ports.length||ports.some(port=>!Number.isInteger(port)||port<1||port>65535)) throw new Error('Provide explicit valid TCP ports covered by the authorization.');
  const authorizations=ports.map(port=>requireSecurityAuthorization(host,port,'nmap',true));
  const authorization=authorizations[0];
  const addresses=await resolveSingleScanTarget(host);
  const pinnedHost=addresses[0].address;
  recordSecurityExecution({authorizationId:authorization.id,tool:'nmap',target:host+':'+ports.join(','),status:'started',detail:{ports,rateLimit:authorization.maxRate}});
  const r=await run(nmap,['--datadir',join(home,'.mycomind','tools','nmap','share','nmap'),'-n','-sT','-Pn','-p',ports.join(','),'--max-rate',String(authorization.maxRate),'--host-timeout',String(authorization.maxDurationSeconds)+'s','--reason','-oX','-',pinnedHost],(authorization.maxDurationSeconds+10)*1000).catch(e=>({stdout:String(e?.stdout||''),stderr:String(e?.stderr||''),code:e?.code??1}));
  const status=(r as any).code===0?'succeeded':'failed';
  recordSecurityExecution({authorizationId:authorization.id,tool:'nmap',target:host+':'+ports.join(','),status,detail:{exitCode:(r as any).code??0,stderr:(r as any).stderr?.slice(0,1000)}});
  return {target:host,ports,resolvedAddresses:addresses,scannedAddress:pinnedHost,scan:'TCP connect / explicitly approved ports',rateLimit:authorization.maxRate+' packets/sec maximum',output:r.stdout.slice(0,18000),stderr:(r as any).stderr?.slice(0,2000),exitCode:(r as any).code??0,authorizationId:authorization.id};
}

async function capture(_args:Record<string,unknown>) {
  recordSecurityExecution({tool:'tshark',target:'local-interface',status:'blocked',detail:{reason:'Separate interface-specific owner approval is not implemented.'}});
  throw new Error('Packet capture is disabled until a separate interface-specific owner approval is implemented.');
}
async function browserOpen(raw:string) {
  const url=new URL(raw);if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw new Error('Only credential-free HTTP(S) URLs are accepted.');
  if(isIP(url.hostname)!==4)throw new Error('Only IP-literal lab targets are accepted; DNS names and rebinding-prone destinations are blocked.');
  const port=Number(url.port||(url.protocol==='https:'?443:80));
  const authorization=requireSecurityAuthorization(url.hostname,port,'browser',false);
  if(!browser) {
    const chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
    browser=await chromium.launchPersistentContext(profile,{headless:false,ignoreHTTPSErrors:true,serviceWorkers:'block',executablePath:existsSync(chrome)?chrome:undefined,viewport:{width:1440,height:900},args:['--no-first-run','--no-default-browser-check','--disable-sync','--disable-extensions']});
    page=browser.pages()[0]||await browser.newPage();events=[];
    await page.route('**/*',async route=>{
      try { const requestUrl=new URL(route.request().url()); if(!['http:','https:'].includes(requestUrl.protocol)||isIP(requestUrl.hostname)!==4){await route.abort('blockedbyclient');return;} requireSecurityAuthorization(requestUrl.hostname,Number(requestUrl.port||(requestUrl.protocol==='https:'?443:80)),'browser',false); await route.continue(); }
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
  if(name==='mycomind_security_nmap_scan')return scanNmap(String(args.host||''),args.ports);
  if(name==='mycomind_security_testssl_scan')return testTls(String(args.host||''),args.port);
  if(name==='mycomind_security_dependency_scan')return scanGrype(String(args.path||''));
  if(name==='mycomind_security_host_audit')return hostAudit();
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
    const target=new URL(link.href,page.url());if(isIP(target.hostname)!==4)throw new Error('Only authorized IP-literal lab destinations can be followed.');requireSecurityAuthorization(target.hostname,Number(target.port||(target.protocol==='https:'?443:80)),'browser',false);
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
