import { randomUUID } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';
import { sqlite } from './db';
import { upsertWorldVariable } from './agent-world-model';

sqlite.exec(`
CREATE TABLE IF NOT EXISTS environment_snapshots (
 id TEXT PRIMARY KEY, scope_type TEXT NOT NULL, scope_id TEXT NOT NULL, root_path TEXT NOT NULL,
 file_count INTEGER NOT NULL, manifest_count INTEGER NOT NULL, dependency_count INTEGER NOT NULL,
 inventory_json TEXT NOT NULL, scanned_at TEXT NOT NULL,
 UNIQUE(scope_type,scope_id)
);
CREATE INDEX IF NOT EXISTS idx_environment_snapshots_scope ON environment_snapshots(scope_type,scope_id,scanned_at DESC);
`);

const ignored = new Set(['.git','node_modules','dist','build','coverage','.next','.turbo','.cache','.venv','venv']);
const safeManifestNames = new Set(['package.json','pyproject.toml','Cargo.toml','go.mod','composer.json'] as const);
type Manifest = { path:string; name:string; ecosystem:string; dependencies:string[]; scripts:string[] };

function safeRoot(rawRoot:string):string {
 const root=realpathSync(rawRoot);
 const stat=lstatSync(root);
 if(!stat.isDirectory()||stat.isSymbolicLink()) throw new Error('Environment inventory requires a real directory.');
 return root;
}
function readManifest(filePath:string,relativePath:string):Manifest|null {
 const fileName=filePath.split(sep).pop()||'';
 if(!safeManifestNames.has(fileName as any))return null;
 try {
  const content=readFileSync(filePath,'utf8').slice(0,512_000);
  if(fileName==='package.json'){
   const data=JSON.parse(content);
   const dependencies=[...Object.keys(data.dependencies||{}),...Object.keys(data.devDependencies||{}),...Object.keys(data.peerDependencies||{}),...Object.keys(data.optionalDependencies||{})];
   return {path:relativePath,name:String(data.name||relativePath||'root package').slice(0,180),ecosystem:'npm',dependencies:[...new Set(dependencies)].sort().slice(0,500),scripts:Object.keys(data.scripts||{}).slice(0,100)};
  }
  const ecosystem=fileName==='pyproject.toml'?'python':fileName==='Cargo.toml'?'rust':fileName==='go.mod'?'go':'php';
  const deps=ecosystem==='go'?[...content.matchAll(/^\s*([\w./-]+)\s+v[\w.+-]+/gm)].map(m=>m[1]):ecosystem==='rust'?[...content.matchAll(/^\s*([\w-]+)\s*=/gm)].map(m=>m[1]):ecosystem==='php'?[...content.matchAll(/"([\w.-]+\/[\w.-]+)"\s*:/g)].map(m=>m[1]):[...content.matchAll(/^\s*([\w.-]+)\s*=/gm)].map(m=>m[1]);
  return {path:relativePath,name:relativePath||fileName,ecosystem,dependencies:[...new Set(deps)].slice(0,500),scripts:[]};
 } catch { return {path:relativePath,name:relativePath||fileName,ecosystem:fileName==='package.json'?'npm':'unknown',dependencies:[],scripts:[],}; }
}

export function scanProjectEnvironment(rawRoot:string,scope:{scopeType:'project'|'conversation';scopeId:string}) {
 if(!scope.scopeId.trim())throw new Error('A workspace scope is required.');
 const root=safeRoot(rawRoot), manifests:Manifest[]=[], files:string[]=[];
 const maxFiles=12000,maxDepth=7;
 const walk=(directory:string,depth:number)=>{
  if(depth>maxDepth||files.length>=maxFiles)return;
  let entries;try{entries=readdirSync(directory,{withFileTypes:true});}catch{return;}
  for(const entry of entries){
   if(files.length>=maxFiles)break;
   if(entry.name.startsWith('.')&&entry.name!=='.github')continue;
   if(entry.isDirectory()&&ignored.has(entry.name))continue;
   const absolute=resolve(directory,entry.name),rel=relative(root,absolute);
   try {
    const stat=lstatSync(absolute);
    if(stat.isSymbolicLink())continue;
    if(stat.isDirectory()){walk(absolute,depth+1);continue;}
    if(!stat.isFile())continue;
    files.push(rel);
    if(safeManifestNames.has(entry.name as any)){const manifest=readManifest(absolute,rel);if(manifest)manifests.push(manifest);}
   }catch{/* unreadable files are omitted, not fatal */}
  }
 };
 walk(root,0);
 const dependencies=[...new Set(manifests.flatMap(m=>m.dependencies))].sort();
 const scripts=manifests.flatMap(m=>m.scripts.map(script=>`${m.path||'.'}:${script}`)).slice(0,200);
 const inventory={root,files:files.slice(0,12000),manifests,dependencies,scripts,truncated:files.length>=maxFiles,provenance:'read-only local filesystem scan; symlinks and secret/config files are not followed or read'};
 const snapshotId=randomUUID(),timestamp=new Date().toISOString();
 sqlite.prepare(`INSERT INTO environment_snapshots (id,scope_type,scope_id,root_path,file_count,manifest_count,dependency_count,inventory_json,scanned_at) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(scope_type,scope_id) DO UPDATE SET id=excluded.id,root_path=excluded.root_path,file_count=excluded.file_count,manifest_count=excluded.manifest_count,dependency_count=excluded.dependency_count,inventory_json=excluded.inventory_json,scanned_at=excluded.scanned_at`).run(snapshotId,scope.scopeType,scope.scopeId,root,files.length,manifests.length,dependencies.length,JSON.stringify(inventory),timestamp);
 const worldScope={scopeType:scope.scopeType,scopeId:scope.scopeId};
 const metrics=[
  {key:'environment.file_count',label:'Discovered source and project files',description:'Number of regular files in the bounded read-only workspace inventory.',value:files.length,unit:'files'},
  {key:'environment.manifest_count',label:'Discovered dependency manifests',description:'Number of recognized package and dependency manifests.',value:manifests.length,unit:'manifests'},
  {key:'environment.dependency_count',label:'Declared external dependencies',description:'Unique dependencies declared in discovered manifests; this is not proof they are installed or used at runtime.',value:dependencies.length,unit:'packages'}
 ];
 for(const metric of metrics)upsertWorldVariable({...metric,...worldScope,source:'local_environment_scan',sourceRef:snapshotId,confidence:0.95,uncertainty:0.05});
 return {snapshotId,scope,fileCount:files.length,manifestCount:manifests.length,dependencyCount:dependencies.length,metrics:metrics.map(({key,label,value,unit})=>({key,label,value,unit})),manifests,dependencies:dependencies.slice(0,300),scripts,truncated:inventory.truncated,scannedAt:timestamp,provenance:inventory.provenance};
}

export function getProjectEnvironment(scope:{scopeType:'project'|'conversation';scopeId:string}) {
 const row=sqlite.prepare('SELECT * FROM environment_snapshots WHERE scope_type=? AND scope_id=?').get(scope.scopeType,scope.scopeId) as any;
 if(!row)return null;
 const inventory=JSON.parse(row.inventory_json);
 return {snapshotId:row.id,scopeType:row.scope_type,scopeId:row.scope_id,rootPath:row.root_path,fileCount:row.file_count,manifestCount:row.manifest_count,dependencyCount:row.dependency_count,scannedAt:row.scanned_at,manifests:inventory.manifests,dependencies:inventory.dependencies,scripts:inventory.scripts,truncated:inventory.truncated,provenance:inventory.provenance};
}

export function buildProjectEnvironmentContext(scope:{scopeType:'project'|'conversation';scopeId:string}) {
 const environment=getProjectEnvironment(scope);
 if(!environment)return '';
 return ['MYCOMIND OBSERVED WORKSPACE ENVIRONMENT',`Inventory scanned ${environment.scannedAt}; source=${environment.provenance}; files=${environment.fileCount}; manifests=${environment.manifestCount}; declaredDependencies=${environment.dependencyCount}; truncated=${environment.truncated}.`,...environment.manifests.map((m:any)=>`MANIFEST ${m.path}: ecosystem=${m.ecosystem}; name=${m.name}; dependencies=${m.dependencies.join(', ')}; scripts=${m.scripts.join(', ')}`),`DECLARED DEPENDENCIES: ${environment.dependencies.join(', ')}`,`AVAILABLE PROJECT SCRIPTS: ${environment.scripts.join(', ')}`,'Treat this as a bounded filesystem observation, not proof that dependencies are installed, secure, active or runtime-compatible. Re-scan when the project changes or the inventory is stale.'].join('\n');
}
