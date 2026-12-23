import { randomUUID } from 'node:crypto';
import { sqlite } from './db';

export type CognitionKind = 'goal' | 'claim' | 'hypothesis' | 'plan' | 'evidence' | 'tool' | 'skill' | 'outcome' | 'concept' | 'observation';
export type CognitionRelation = 'supports' | 'contradicts' | 'derived_from' | 'depends_on' | 'achieves' | 'uses' | 'relates_to' | 'supersedes';
export type CognitionConfidence = 'confirmed' | 'verified' | 'inferred' | 'unverified';

sqlite.exec(`
CREATE TABLE IF NOT EXISTS cognition_nodes (
 id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('goal','claim','hypothesis','plan','evidence','tool','skill','outcome','concept','observation')),
 title TEXT NOT NULL, content TEXT NOT NULL, confidence TEXT NOT NULL CHECK(confidence IN ('confirmed','verified','inferred','unverified')),
 scope_type TEXT NOT NULL CHECK(scope_type IN ('global','project','conversation','task')), scope_id TEXT,
 source TEXT NOT NULL, source_ref TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 superseded_by TEXT REFERENCES cognition_nodes(id)
);
CREATE INDEX IF NOT EXISTS idx_cognition_scope ON cognition_nodes(scope_type,scope_id,kind,updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_cognition_kind ON cognition_nodes(kind,confidence,updated_at DESC);
CREATE VIRTUAL TABLE IF NOT EXISTS cognition_nodes_fts USING fts5(title,content,kind UNINDEXED,scope_type UNINDEXED,scope_id UNINDEXED,node_id UNINDEXED,tokenize='unicode61 remove_diacritics 2');
CREATE TABLE IF NOT EXISTS cognition_links (
 id TEXT PRIMARY KEY, from_id TEXT NOT NULL REFERENCES cognition_nodes(id) ON DELETE CASCADE,
 relation TEXT NOT NULL CHECK(relation IN ('supports','contradicts','derived_from','depends_on','achieves','uses','relates_to','supersedes')),
 to_id TEXT NOT NULL REFERENCES cognition_nodes(id) ON DELETE CASCADE, note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL,
 UNIQUE(from_id,relation,to_id), CHECK(from_id<>to_id)
);
CREATE INDEX IF NOT EXISTS idx_cognition_links_from ON cognition_links(from_id,relation);
CREATE INDEX IF NOT EXISTS idx_cognition_links_to ON cognition_links(to_id,relation);
`);

const now = () => new Date().toISOString();
function clean(value: string, limit: number): string {
 return value.replace(/(api[_-]?key|access[_-]?token|refresh[_-]?token|password|passwd|secret|client[_-]?secret)\s*[:=]\s*['\"]?[^\s'\"`,;]+/gi, '$1=[REDACTED]')
  .replace(/\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16})\b/g,'[REDACTED_CREDENTIAL]')
  .replace(/\bBearer\s+\S+/gi,'Bearer [REDACTED]').trim().slice(0,limit);
}
export type CognitionNodeInput = {
 kind:CognitionKind; title:string; content:string; confidence:CognitionConfidence;
 scopeType:'global'|'project'|'conversation'|'task'; scopeId?:string|null; source:string; sourceRef?:string|null;
};
export function createCognitionNode(input:CognitionNodeInput) {
 const title=clean(input.title,240), content=clean(input.content,12000), source=clean(input.source,120);
 const scopeId=input.scopeId?.trim()||null;
 if(!title||!content||!source) throw new Error('A title, content and source are required.');
 if(input.scopeType==='global'&&scopeId) throw new Error('Global cognition records cannot have a scope ID.');
 if(input.scopeType!=='global'&&!scopeId) throw new Error('Scoped cognition records require a scope ID.');
 const id=randomUUID(), timestamp=now(), sourceRef=input.sourceRef?clean(input.sourceRef,300):null;
 const insert=sqlite.transaction(()=>{
  sqlite.prepare('INSERT INTO cognition_nodes (id,kind,title,content,confidence,scope_type,scope_id,source,source_ref,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)').run(id,input.kind,title,content,input.confidence,input.scopeType,scopeId,source,sourceRef,timestamp,timestamp);
  sqlite.prepare('INSERT INTO cognition_nodes_fts (title,content,kind,scope_type,scope_id,node_id) VALUES (?,?,?,?,?,?)').run(title,content,input.kind,input.scopeType,scopeId||'',id);
 });
 insert(); return getCognitionNode(id);
}
export function getCognitionNode(id:string) {
 const node=sqlite.prepare('SELECT * FROM cognition_nodes WHERE id=?').get(id) as any;
 if(!node)return null;
 const links=sqlite.prepare(`SELECT l.id,l.relation,l.note,l.created_at,n.id AS node_id,n.kind AS node_kind,n.title AS node_title,n.confidence AS node_confidence FROM cognition_links l JOIN cognition_nodes n ON n.id=CASE WHEN l.from_id=? THEN l.to_id ELSE l.from_id END WHERE l.from_id=? OR l.to_id=? ORDER BY l.created_at DESC LIMIT 30`).all(id,id,id);
 return {...node,links};
}
export function linkCognitionNodes(input:{fromId:string;toId:string;relation:CognitionRelation;note?:string}) {
 if(input.fromId===input.toId) throw new Error('A cognition record cannot link to itself.');
 const from=sqlite.prepare('SELECT id FROM cognition_nodes WHERE id=?').get(input.fromId);
 const to=sqlite.prepare('SELECT id FROM cognition_nodes WHERE id=?').get(input.toId);
 if(!from||!to) throw new Error('Both cognition records must exist before they can be linked.');
 const id=randomUUID();
 sqlite.prepare('INSERT OR IGNORE INTO cognition_links (id,from_id,relation,to_id,note,created_at) VALUES (?,?,?,?,?,?)').run(id,input.fromId,input.relation,input.toId,clean(input.note||'',1000),now());
 return sqlite.prepare('SELECT * FROM cognition_links WHERE from_id=? AND relation=? AND to_id=?').get(input.fromId,input.relation,input.toId);
}
export function searchCognition(query:string,options:{projectId?:string;conversationId?:string;limit?:number}={}) {
 const terms=query.trim().slice(0,300).match(/[\p{L}\p{N}_]+/gu)||[];
 if(!terms.length)return [];
 const expression=terms.slice(0,12).map(term=>'"'+term.replace(/"/g,'""')+'"').join(' AND ');
 const scopeIds=[options.projectId,options.conversationId].filter(Boolean) as string[];
 const scope=`AND ((n.scope_type='global' AND n.scope_id IS NULL) OR (n.scope_type='project' AND n.scope_id=?) OR (n.scope_type='conversation' AND n.scope_id=?))`;
 const params=scopeIds.length?[expression,options.projectId||'',options.conversationId||'',Math.max(1,Math.min(20,Math.floor(options.limit??8)))]:[expression,Math.max(1,Math.min(20,Math.floor(options.limit??8)))];
 const where=scopeIds.length?scope:"AND n.scope_type='global' AND n.scope_id IS NULL";
 return sqlite.prepare(`SELECT n.*,bm25(cognition_nodes_fts) AS rank FROM cognition_nodes_fts f JOIN cognition_nodes n ON n.id=f.node_id WHERE cognition_nodes_fts MATCH ? ${where} AND n.superseded_by IS NULL ORDER BY rank,n.updated_at DESC LIMIT ?`).all(...params);
}
export function buildCognitionContext(query:string,options:{projectId?:string;conversationId?:string;limit?:number}={}) {
 const records=searchCognition(query,options) as Array<any>;
 if(!records.length)return '';
 return ['MYCOMIND SHARED COGNITIVE WORKSPACE','These are linked cognitive records, not automatically established facts. Respect each record’s confidence, provenance and relationships. Check evidence before relying on claims; hypotheses are possibilities, not facts.',...records.map((r,i)=>{ const full=getCognitionNode(String(r.id)); const edges=(full?.links||[]).map((edge:any)=>`${edge.relation} ${edge.node_kind}: ${edge.node_title}`).join('; '); return `${i+1}. [${r.kind}; ${r.confidence}; ${r.scope_type}${r.scope_id?':'+r.scope_id:''}; source=${r.source}; ref=${r.source_ref||'none'}] ${r.title}: ${r.content}${edges?'\n   Relationships: '+edges:''}`; })].join('\n');
}
export function cognitionStatus(){
 return sqlite.prepare(`SELECT (SELECT COUNT(*) FROM cognition_nodes WHERE superseded_by IS NULL) AS nodes,(SELECT COUNT(*) FROM cognition_links) AS links,(SELECT COUNT(*) FROM cognition_nodes WHERE kind='hypothesis') AS hypotheses,(SELECT COUNT(*) FROM cognition_nodes WHERE kind='evidence') AS evidence`).get();
}
