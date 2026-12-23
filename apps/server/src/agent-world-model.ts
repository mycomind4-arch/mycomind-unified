import { randomUUID } from 'node:crypto';
import { sqlite } from './db';

export type WorldScope = 'global' | 'project' | 'conversation' | 'task';
export type CausalVariableInput = { key:string; label:string; description:string; value:number; unit?:string; uncertainty?:number; confidence?:number; scopeType:WorldScope; scopeId?:string|null; source:string; sourceRef?:string|null };
export type CausalEdgeInput = { causeKey:string; effectKey:string; coefficient:number; mechanism:string; confidence?:number; evidenceRef?:string|null; scopeType:WorldScope; scopeId?:string|null };
export type CausalIntervention = { key:string; value:number };

sqlite.exec(`
CREATE TABLE IF NOT EXISTS world_variables (
 id TEXT PRIMARY KEY, variable_key TEXT NOT NULL, label TEXT NOT NULL, description TEXT NOT NULL,
 value REAL NOT NULL, unit TEXT NOT NULL DEFAULT '', uncertainty REAL NOT NULL DEFAULT 0.1 CHECK(uncertainty>=0 AND uncertainty<=1),
 confidence REAL NOT NULL DEFAULT 0.5 CHECK(confidence>=0 AND confidence<=1),
 scope_type TEXT NOT NULL CHECK(scope_type IN ('global','project','conversation','task')), scope_id TEXT NOT NULL DEFAULT '',
 source TEXT NOT NULL, source_ref TEXT, observed_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 UNIQUE(variable_key,scope_type,scope_id)
);
CREATE INDEX IF NOT EXISTS idx_world_variables_scope ON world_variables(scope_type,scope_id,updated_at DESC);
CREATE TABLE IF NOT EXISTS causal_edges (
 id TEXT PRIMARY KEY, cause_key TEXT NOT NULL, effect_key TEXT NOT NULL, coefficient REAL NOT NULL,
 mechanism TEXT NOT NULL, confidence REAL NOT NULL DEFAULT 0.5 CHECK(confidence>=0 AND confidence<=1),
 scope_type TEXT NOT NULL CHECK(scope_type IN ('global','project','conversation','task')), scope_id TEXT NOT NULL DEFAULT '',
 evidence_ref TEXT, evaluation_count INTEGER NOT NULL DEFAULT 0, mean_abs_error REAL,
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 UNIQUE(cause_key,effect_key,scope_type,scope_id), CHECK(cause_key<>effect_key)
);
CREATE INDEX IF NOT EXISTS idx_causal_edges_scope ON causal_edges(scope_type,scope_id);
CREATE TABLE IF NOT EXISTS world_scenarios (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL, scope_type TEXT NOT NULL,
 scope_id TEXT NOT NULL DEFAULT '', interventions_json TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS world_predictions (
 id TEXT PRIMARY KEY, scenario_id TEXT NOT NULL REFERENCES world_scenarios(id) ON DELETE CASCADE,
 variable_key TEXT NOT NULL, baseline_value REAL NOT NULL, predicted_value REAL NOT NULL,
 lower_bound REAL NOT NULL, upper_bound REAL NOT NULL, confidence REAL NOT NULL,
 actual_value REAL, absolute_error REAL, evaluated_at TEXT, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_world_predictions_pending ON world_predictions(variable_key,evaluated_at,created_at);
CREATE TABLE IF NOT EXISTS world_observations (
 id TEXT PRIMARY KEY, variable_key TEXT NOT NULL, value REAL NOT NULL, unit TEXT NOT NULL DEFAULT '',
 scope_type TEXT NOT NULL, scope_id TEXT NOT NULL DEFAULT '', source TEXT NOT NULL, source_ref TEXT,
 compared_predictions_json TEXT NOT NULL DEFAULT '[]', observed_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_world_observations_scope ON world_observations(scope_type,scope_id,observed_at DESC);
`);

const now=()=>new Date().toISOString();
const bounded=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
const clean=(v:string,n:number)=>v.replace(/(api[_-]?key|access[_-]?token|refresh[_-]?token|password|passwd|secret|client[_-]?secret)\s*[:=]\s*['\"]?[^\s'\"`,;]+/gi,'$1=[REDACTED]').replace(/\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16})\b/g,'[REDACTED_CREDENTIAL]').replace(/\bBearer\s+\S+/gi,'Bearer [REDACTED]').trim().slice(0,n);
function validateScope(type:WorldScope,id?:string|null){if(type==='global'&&id)throw new Error('Global world records cannot have a scope ID.');if(type!=='global'&&!id?.trim())throw new Error('Scoped world records require a scope ID.');}
function scopeSql(type:WorldScope,id?:string|null){return type==='global'?{sql:"scope_type='global' AND scope_id='' ",args:[] as unknown[]}:{sql:'scope_type=? AND scope_id=?',args:[type,id]};}
export function upsertWorldVariable(input:CausalVariableInput){
 validateScope(input.scopeType,input.scopeId); if(!input.key.trim()||!input.label.trim()||!input.description.trim()||!input.source.trim())throw new Error('Variable key, label, description and source are required.');
 if(!Number.isFinite(input.value))throw new Error('Variable value must be finite.');
 const uncertainty=bounded(input.uncertainty??0.1,0,1),confidence=bounded(input.confidence??0.5,0,1),timestamp=now(),id=randomUUID();
 const scopeId=input.scopeId||'';
 sqlite.prepare(`INSERT INTO world_variables (id,variable_key,label,description,value,unit,uncertainty,confidence,scope_type,scope_id,source,source_ref,observed_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(variable_key,scope_type,scope_id) DO UPDATE SET label=excluded.label,description=excluded.description,value=excluded.value,unit=excluded.unit,uncertainty=excluded.uncertainty,confidence=excluded.confidence,source=excluded.source,source_ref=excluded.source_ref,observed_at=excluded.observed_at,updated_at=excluded.updated_at`).run(id,clean(input.key,120),clean(input.label,180),clean(input.description,1200),input.value,clean(input.unit||'',40),uncertainty,confidence,input.scopeType,scopeId,clean(input.source,100),input.sourceRef?clean(input.sourceRef,240):null,timestamp,timestamp);
 return getWorldVariable(input.key,input.scopeType,scopeId);
}
export function getWorldVariable(key:string,type:WorldScope,id?:string|null){const s=scopeSql(type,id);return sqlite.prepare(`SELECT * FROM world_variables WHERE variable_key=? AND ${s.sql}`).get(key,...s.args) as any||null;}
export function listWorldVariables(options:{scopeType?:WorldScope;scopeId?:string;limit?:number}={}){
 const limit=bounded(Math.floor(options.limit??100),1,500);
 if(options.scopeType&&options.scopeType!=='global'&&!options.scopeId)throw new Error('A scope ID is required.');
 if(options.scopeType==='global')return sqlite.prepare("SELECT * FROM world_variables WHERE scope_type='global' AND scope_id=''  ORDER BY updated_at DESC LIMIT ?").all(limit);
 if(options.scopeType)return sqlite.prepare("SELECT * FROM world_variables WHERE (scope_type='global' AND scope_id='' ) OR (scope_type=? AND scope_id=?) ORDER BY updated_at DESC LIMIT ?").all(options.scopeType,options.scopeId,limit);
 return sqlite.prepare('SELECT * FROM world_variables ORDER BY updated_at DESC LIMIT ?').all(limit);
}
export function upsertCausalEdge(input:CausalEdgeInput){
 validateScope(input.scopeType,input.scopeId);if(input.causeKey===input.effectKey)throw new Error('A variable cannot directly cause itself.');
 if(!Number.isFinite(input.coefficient)||Math.abs(input.coefficient)>100000)throw new Error('Causal coefficient is invalid.');
 if(!input.mechanism.trim())throw new Error('Describe the causal mechanism.');
 const s=scopeSql(input.scopeType,input.scopeId);
 const existing=sqlite.prepare(`SELECT cause_key,effect_key FROM causal_edges WHERE ${s.sql}`).all(...s.args) as Array<{cause_key:string;effect_key:string}>;
 const adjacency=new Map<string,string[]>();for(const edge of existing){if(edge.cause_key===input.causeKey&&edge.effect_key===input.effectKey)continue;const list=adjacency.get(edge.cause_key)||[];list.push(edge.effect_key);adjacency.set(edge.cause_key,list);}
 const stack=[input.effectKey],visited=new Set<string>();while(stack.length){const current=stack.pop()!;if(current===input.causeKey)throw new Error('This causal edge would create a cycle. Causal models must remain acyclic.');if(visited.has(current))continue;visited.add(current);stack.push(...(adjacency.get(current)||[]));}
 const cause=sqlite.prepare(`SELECT variable_key FROM world_variables WHERE variable_key=? AND (${s.sql})`).get(input.causeKey,...s.args);
 const effect=sqlite.prepare(`SELECT variable_key FROM world_variables WHERE variable_key=? AND (${s.sql})`).get(input.effectKey,...s.args);
 if(!cause||!effect)throw new Error('Both causal variables must exist in the same scope before linking.');
 const timestamp=now(),id=randomUUID();
 sqlite.prepare(`INSERT INTO causal_edges (id,cause_key,effect_key,coefficient,mechanism,confidence,scope_type,scope_id,evidence_ref,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(cause_key,effect_key,scope_type,scope_id) DO UPDATE SET coefficient=excluded.coefficient,mechanism=excluded.mechanism,confidence=excluded.confidence,evidence_ref=excluded.evidence_ref,updated_at=excluded.updated_at`).run(id,input.causeKey,input.effectKey,input.coefficient,clean(input.mechanism,1200),bounded(input.confidence??0.5,0,1),input.scopeType,input.scopeId||'',input.evidenceRef?clean(input.evidenceRef,240):null,timestamp,timestamp);
 return sqlite.prepare(`SELECT * FROM causal_edges WHERE cause_key=? AND effect_key=? AND ${s.sql}`).get(input.causeKey,input.effectKey,...s.args);
}
export function listCausalEdges(options:{scopeType?:WorldScope;scopeId?:string}={}){
 if(options.scopeType==='global')return sqlite.prepare("SELECT * FROM causal_edges WHERE scope_type='global' AND scope_id=''  ORDER BY updated_at DESC").all();
 if(options.scopeType){if(!options.scopeId)throw new Error('A scope ID is required.');return sqlite.prepare("SELECT * FROM causal_edges WHERE (scope_type='global' AND scope_id='' ) OR (scope_type=? AND scope_id=?) ORDER BY updated_at DESC").all(options.scopeType,options.scopeId);}
 return sqlite.prepare('SELECT * FROM causal_edges ORDER BY updated_at DESC').all();
}
function graphFor(type:WorldScope,id?:string|null){
 const variables=(type==='global'?sqlite.prepare("SELECT * FROM world_variables WHERE scope_type='global' AND scope_id='' ").all():sqlite.prepare("SELECT * FROM world_variables WHERE (scope_type='global' AND scope_id='' ) OR (scope_type=? AND scope_id=?)").all(type,id)) as any[];
 const edges=(type==='global'?sqlite.prepare("SELECT * FROM causal_edges WHERE scope_type='global' AND scope_id='' ").all():sqlite.prepare("SELECT * FROM causal_edges WHERE (scope_type='global' AND scope_id='' ) OR (scope_type=? AND scope_id=?)").all(type,id)) as any[];
 const vars=new Map(variables.map(v=>[v.variable_key,v]));
 return {variables:vars,edges:edges.filter(e=>vars.has(e.cause_key)&&vars.has(e.effect_key))};
}
function topologicalOrder(keys:string[],edges:any[]){
 const indegree=new Map(keys.map(k=>[k,0])),out=new Map(keys.map(k=>[k,[] as string[]]));
 for(const e of edges){out.get(e.cause_key)?.push(e.effect_key);indegree.set(e.effect_key,(indegree.get(e.effect_key)||0)+1);}
 const queue=keys.filter(k=>indegree.get(k)===0),ordered:string[]=[];
 while(queue.length){const k=queue.shift()!;ordered.push(k);for(const next of out.get(k)||[]){const n=(indegree.get(next)||0)-1;indegree.set(next,n);if(n===0)queue.push(next);}}
 if(ordered.length!==keys.length)throw new Error('Causal graph contains a cycle. Break the cycle before simulating interventions.');
 return ordered;
}
export function simulateWorldScenario(input:{title:string;description?:string;scopeType:WorldScope;scopeId?:string|null;interventions:CausalIntervention[]}){
 validateScope(input.scopeType,input.scopeId);if(!input.title.trim())throw new Error('Scenario title is required.');if(!Array.isArray(input.interventions)||input.interventions.length>30)throw new Error('Provide up to 30 interventions.');
 const graph=graphFor(input.scopeType,input.scopeId);if(!graph.variables.size)throw new Error('No world variables exist in this scope yet. Add observed variables before simulating.');
 const keys=[...graph.variables.keys()],order=topologicalOrder(keys,graph.edges),baseline=new Map<string,number>(),predicted=new Map<string,number>(),intervened=new Set<string>();
 for(const [key,v] of graph.variables)baseline.set(key,Number(v.value));
 for(const action of input.interventions){if(!graph.variables.has(action.key))throw new Error(`Unknown intervention variable: ${action.key}`);if(!Number.isFinite(action.value))throw new Error('Intervention values must be finite.');predicted.set(action.key,action.value);intervened.add(action.key);}
 for(const key of order){if(intervened.has(key))continue;const v=graph.variables.get(key);let value=Number(v.value);for(const edge of graph.edges.filter(e=>e.effect_key===key)){const parent=graph.variables.get(edge.cause_key);const parentValue=predicted.get(edge.cause_key)??Number(parent.value);value+=(parentValue-Number(parent.value))*Number(edge.coefficient);}predicted.set(key,value);}
 const scenarioId=randomUUID(),timestamp=now(),interventions=input.interventions.map(i=>({key:i.key,value:i.value}));
 const confidenceFor=(key:string)=>{const incoming=graph.edges.filter(e=>e.effect_key===key);if(!incoming.length)return Number(graph.variables.get(key).confidence);return incoming.reduce((a,e)=>a+Number(e.confidence),0)/incoming.length;};
 const insert=sqlite.transaction(()=>{
  sqlite.prepare('INSERT INTO world_scenarios (id,title,description,scope_type,scope_id,interventions_json,status,created_at) VALUES (?,?,?,?,?,?,?,?)').run(scenarioId,clean(input.title,180),clean(input.description||'',1500),input.scopeType,input.scopeId||'',JSON.stringify(interventions),'simulated',timestamp);
  const add=sqlite.prepare('INSERT INTO world_predictions (id,scenario_id,variable_key,baseline_value,predicted_value,lower_bound,upper_bound,confidence,created_at) VALUES (?,?,?,?,?,?,?,?,?)');
  for(const key of order){const v=graph.variables.get(key),value=predicted.get(key)!,confidence=bounded(confidenceFor(key),0,1),spread=Math.abs(value||1)*(Number(v.uncertainty)+((1-confidence)*0.25));add.run(randomUUID(),scenarioId,key,baseline.get(key),value,value-spread,value+spread,confidence,timestamp);}
 });insert();return getWorldScenario(scenarioId);
}
export function getWorldScenario(id:string){const scenario=sqlite.prepare('SELECT * FROM world_scenarios WHERE id=?').get(id) as any;if(!scenario)return null;return {...scenario,interventions:JSON.parse(scenario.interventions_json),predictions:sqlite.prepare('SELECT * FROM world_predictions WHERE scenario_id=? ORDER BY variable_key').all(id)};}
function ancestorEdges(target:string,edges:any[]){const needed=new Set<string>();const visit=(key:string)=>{for(const e of edges.filter(edge=>edge.effect_key===key)){if(!needed.has(e.id)){needed.add(e.id);visit(e.cause_key);}}};visit(target);return edges.filter(e=>needed.has(e.id));}
export function recordWorldObservation(input:{key:string;value:number;unit?:string;scopeType:WorldScope;scopeId?:string|null;source:string;sourceRef?:string|null}){
 validateScope(input.scopeType,input.scopeId);if(!Number.isFinite(input.value)||!input.key.trim()||!input.source.trim())throw new Error('Observation requires a variable key, finite value and source.');
 const graph=graphFor(input.scopeType,input.scopeId);if(!graph.variables.has(input.key))throw new Error('Observed variable must first be registered in the world model.');
 const timestamp=now(),id=randomUUID(),scope=scopeSql(input.scopeType,input.scopeId);
 const pending=sqlite.prepare(`SELECT p.*,s.scope_type,s.scope_id FROM world_predictions p JOIN world_scenarios s ON s.id=p.scenario_id WHERE p.variable_key=? AND p.evaluated_at IS NULL AND s.scope_type=? AND COALESCE(s.scope_id,'')=COALESCE(?, '') ORDER BY p.created_at DESC LIMIT 100`).all(input.key,input.scopeType,input.scopeId||'') as any[];
 const comparisons=pending.map(p=>({predictionId:p.id,scenarioId:p.scenario_id,predicted:p.predicted_value,actual:input.value,absoluteError:Math.abs(Number(p.predicted_value)-input.value),confidence:p.confidence}));
 const transaction=sqlite.transaction(()=>{
  sqlite.prepare('INSERT INTO world_observations (id,variable_key,value,unit,scope_type,scope_id,source,source_ref,compared_predictions_json,observed_at) VALUES (?,?,?,?,?,?,?,?,?,?)').run(id,input.key,input.value,clean(input.unit||'',40),input.scopeType,input.scopeId||'',clean(input.source,100),input.sourceRef?clean(input.sourceRef,240):null,JSON.stringify(comparisons),timestamp);
  sqlite.prepare('UPDATE world_variables SET value=?,unit=CASE WHEN ?<>\'\' THEN ? ELSE unit END,source=?,source_ref=?,observed_at=?,updated_at=? WHERE variable_key=? AND '+scope.sql).run(input.value,input.unit||'',clean(input.unit||'',40),clean(input.source,100),input.sourceRef?clean(input.sourceRef,240):null,timestamp,timestamp,input.key,...scope.args);
  const update=sqlite.prepare('UPDATE world_predictions SET actual_value=?,absolute_error=?,evaluated_at=? WHERE id=? AND evaluated_at IS NULL');
  for(const p of pending)update.run(input.value,Math.abs(Number(p.predicted_value)-input.value),timestamp,p.id);
  // Update calibration evidence, not the causal coefficient itself. A miss cannot
  // identify which link was wrong, so coefficients require a separate experiment.
  const affected=ancestorEdges(input.key,graph.edges);const byId=new Map(affected.map(e=>[e.id,e]));
  for(const edge of byId.values()){const prior=Number(edge.mean_abs_error||0),count=Number(edge.evaluation_count||0),errors=comparisons.map(c=>c.absoluteError);if(!errors.length)continue;const error=errors.reduce((a,b)=>a+b,0)/errors.length;sqlite.prepare('UPDATE causal_edges SET evaluation_count=evaluation_count+1,mean_abs_error=?,confidence=?,updated_at=? WHERE id=?').run((prior*count+error)/(count+1),bounded(Number(edge.confidence)*0.98+(error===0?0.02:0),0.05,0.99),timestamp,edge.id);}
 });transaction();
 return {observation:sqlite.prepare('SELECT * FROM world_observations WHERE id=?').get(id),comparisons,modelUpdated:true,coefficientPolicy:'Causal coefficients are not automatically changed from a single downstream error.'};
}
export function analyzeWorldModel(options:{scopeType?:WorldScope;scopeId?:string}={}){
 const variables=listWorldVariables({...options,limit:500}) as any[],edges=listCausalEdges(options) as any[];
 const parents=new Map<string,Set<string>>(),children=new Map<string,Set<string>>();
 for(const v of variables){parents.set(v.variable_key,new Set());children.set(v.variable_key,new Set());}
 for(const e of edges){parents.get(e.effect_key)?.add(e.cause_key);children.get(e.cause_key)?.add(e.effect_key);}
 const closure=(start:string,adjacency:Map<string,Set<string>>)=>{const found=new Set<string>(),stack=[...(adjacency.get(start)||[])];while(stack.length){const key=stack.pop()!;if(found.has(key))continue;found.add(key);stack.push(...(adjacency.get(key)||[]));}return [...found];};
 const dependencyMap=variables.map(v=>({key:v.variable_key,upstreamDependencies:closure(v.variable_key,parents),downstreamImpacts:closure(v.variable_key,children).length,directParents:[...(parents.get(v.variable_key)||[])],directChildren:[...(children.get(v.variable_key)||[])]}));
 const leverageOpportunities=dependencyMap.filter(item=>item.downstreamImpacts>=2&&Number(variables.find(v=>v.variable_key===item.key)?.confidence)>=0.75&&Number(variables.find(v=>v.variable_key===item.key)?.uncertainty)<=0.25).sort((a,b)=>b.downstreamImpacts-a.downstreamImpacts);
 const highImpactRisks=edges.filter(e=>Number(e.confidence)<0.6||Number(e.mean_abs_error??0)>0.5).map(e=>({cause:e.cause_key,effect:e.effect_key,confidence:e.confidence,meanAbsoluteError:e.mean_abs_error,mechanism:e.mechanism}));
 const disconnected=variables.filter(v=>(parents.get(v.variable_key)?.size||0)===0&&(children.get(v.variable_key)?.size||0)===0).map(v=>v.variable_key);
 const uncertain=variables.filter(v=>Number(v.uncertainty)>=0.5||Number(v.confidence)<0.5).map(v=>({key:v.variable_key,uncertainty:v.uncertainty,confidence:v.confidence}));
 return {variableCount:variables.length,edgeCount:edges.length,dependencyMap,leverageOpportunities,highImpactRisks,disconnectedVariables:disconnected,uncertainVariables:uncertain,interpretation:'Graph structure identifies modeled dependencies and candidate leverage points; it cannot establish causality beyond the entered mechanisms and evidence.'};
}

export function buildWorldModelContext(query:string,options:{scopeType?:WorldScope;scopeId?:string}={}){
 const variables=listWorldVariables({scopeType:options.scopeType,scopeId:options.scopeId,limit:80}) as any[];if(!variables.length)return '';
 const edges=listCausalEdges({scopeType:options.scopeType,scopeId:options.scopeId}) as any[];
 const tokens=(query.toLowerCase().match(/[\p{L}\p{N}_]+/gu)||[]).filter(t=>t.length>2);
 const relevant=variables.filter(v=>!tokens.length||tokens.some(t=>(v.variable_key+' '+v.label+' '+v.description).toLowerCase().includes(t)));
 const selected=relevant.length?relevant:variables.slice(0,20);const keys=new Set(selected.map(v=>v.variable_key));
 const selectedEdges=edges.filter(e=>keys.has(e.cause_key)&&keys.has(e.effect_key));
 const analysis=analyzeWorldModel(options);
 return ['MYCOMIND WORLD MODEL','This is an explicitly scoped, evidence-labelled causal model. Coefficients encode proposed local linear effects, not universal laws. Predictions are conditional on current observations and listed mechanisms. Do not invent missing edges. For consequential choices, formulate competing interventions and call the scenario simulator before acting; report assumptions, confidence and unknowns.',...selected.map(v=>`VARIABLE ${v.variable_key}: ${v.label}; observed=${v.value}${v.unit?' '+v.unit:''}; uncertainty=${v.uncertainty}; confidence=${v.confidence}; source=${v.source}; description=${v.description}`),...selectedEdges.map(e=>`CAUSAL EDGE ${e.cause_key} -> ${e.effect_key}: coefficient=${e.coefficient}; confidence=${e.confidence}; mechanism=${e.mechanism}; evaluations=${e.evaluation_count}; mean_abs_error=${e.mean_abs_error??'not measured'}`),`POTENTIAL LEVERAGE POINTS: ${JSON.stringify(analysis.leverageOpportunities)}`,`MODELED RISKS: ${JSON.stringify(analysis.highImpactRisks)}`,`UNCERTAIN VARIABLES: ${JSON.stringify(analysis.uncertainVariables)}`].join('\n');
}
export function recordProjectRunStarted(projectId:string,runId:string){
 const defaults=[
  {key:'project.run.success',label:'Latest project run success',description:'Whether the latest project run passed independent verification.',value:0.5,unit:'boolean',confidence:0.2,uncertainty:0.5},
  {key:'project.run.repair_attempts',label:'Latest project run repair attempts',description:'Number of repair attempts required by the latest project run.',value:0,unit:'attempts',confidence:0.2,uncertainty:0.5},
  {key:'project.run.active',label:'Project run active',description:'Whether a project run is currently executing.',value:1,unit:'boolean',confidence:1,uncertainty:0}
 ];
 for(const item of defaults){if(!getWorldVariable(item.key,'project',projectId))upsertWorldVariable({...item,scopeType:'project',scopeId:projectId,source:'project_run_lifecycle',sourceRef:runId});}
 const active=upsertWorldVariable({...defaults[2],value:1,scopeType:'project',scopeId:projectId,source:'project_run_lifecycle',sourceRef:runId});
 return {active,trackedVariables:defaults.map(item=>item.key)};
}
export function recordProjectRunOutcome(projectId:string,runId:string,success:boolean|null,repairAttempts:number){
 const candidates=[...(success===null?[]:[{key:'project.run.success',value:success?1:0,unit:'boolean'},{key:'project.run.verification_passed',value:success?1:0,unit:'boolean'}]),{key:'project.run.repair_attempts',value:repairAttempts,unit:'attempts'},{key:'project.run.active',value:0,unit:'boolean'}];
 const results=[];for(const item of candidates){if(!getWorldVariable(item.key,'project',projectId))continue;results.push(recordWorldObservation({key:item.key,value:item.value,unit:item.unit,scopeType:'project',scopeId:projectId,source:'verified_project_run',sourceRef:runId}));}
 return results;
}

export function worldModelStatus(options:{scopeType?:WorldScope;scopeId?:string}={}){
 const variables=listWorldVariables({...options,limit:500}) as any[],edges=listCausalEdges(options) as any[];
 const scenarios=sqlite.prepare('SELECT COUNT(*) AS count FROM world_scenarios'+(options.scopeType?' WHERE scope_type=? AND COALESCE(scope_id,\'\')=COALESCE(?,\'\')':'')).get(...(options.scopeType?[options.scopeType,options.scopeId||'']:[])) as any;
 const predictions=sqlite.prepare('SELECT COUNT(*) AS total,SUM(CASE WHEN evaluated_at IS NOT NULL THEN 1 ELSE 0 END) AS evaluated,AVG(absolute_error) AS mean_abs_error FROM world_predictions').get() as any;
 return {variables:variables.length,causalEdges:edges.length,scenarios:scenarios.count,predictions:predictions.total||0,evaluatedPredictions:predictions.evaluated||0,meanAbsoluteError:predictions.mean_abs_error??null};
}
