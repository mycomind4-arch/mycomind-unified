/**
 * Isolated Capability Compiler. Produces declarative procedures only;
 * compiled capabilities are never executable code or automatic permissions.
 */
export type CapabilityStep = { id:string; instruction:string; expectedResult:string; verification:string; effect:"read"|"write"|"external" };
export type CapabilityTrace = {
 task:string; objective:string; steps:CapabilityStep[]; prerequisites?:string[];
 verification:{status:"verified"|"failed"|"incomplete";checks:Array<{name:string;status:"passed"|"failed"|"skipped"}>};
 evidenceRefs:string[];
};
export type CompiledCapability = {
 schemaVersion:1; id:string; name:string; objective:string; triggers:string[];
 prerequisites:string[]; steps:CapabilityStep[]; requiredChecks:string[];
 requiresHumanApproval:boolean; provenance:{evidenceRefs:string[];passedChecks:string[]};
};
export type CompilationResult = {accepted:true;capability:CompiledCapability}|{accepted:false;issues:string[]};
const clean=(v:string,n:number)=>v.replace(/(api[_-]?key|access[_-]?token|refresh[_-]?token|password|passwd|secret|client[_-]?secret)\s*[:=]\s*['"]?[^\s'",;]+/gi,"$1=[REDACTED]").replace(/\b(?:sk-[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{12,})\b/g,"[REDACTED]").replace(/\bBearer\s+\S+/gi,"Bearer [REDACTED]").replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g,"[EMAIL]").replace(/\s+/g," ").trim().slice(0,n);
const slug=(v:string)=>clean(v.toLowerCase(),100).replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,72);
export function compileVerifiedCapability(trace:CapabilityTrace):CompilationResult{
 const issues:string[]=[];const task=clean(trace.task||"",500),objective=clean(trace.objective||"",1200);
 if(trace.verification.status!=="verified")issues.push("Only independently verified task traces can become capabilities.");
 const passed=trace.verification.checks.filter(c=>c.status==="passed").map(c=>clean(c.name,120)).filter(Boolean);
 if(!passed.length)issues.push("At least one independently passed verification check is required.");
 if(!trace.evidenceRefs.length)issues.push("At least one evidence reference is required.");
 if(!task||!objective)issues.push("A task and objective are required.");
 if(!Array.isArray(trace.steps)||trace.steps.length===0||trace.steps.length>30)issues.push("A capability must contain between 1 and 30 steps.");
 const seen=new Set<string>();
 for(const [i,s] of (trace.steps||[]).entries()){if(!s.id?.trim()||seen.has(s.id))issues.push("Step "+(i+1)+" has a missing or duplicate ID.");seen.add(s.id);if(!s.instruction?.trim()||!s.expectedResult?.trim()||!s.verification?.trim())issues.push("Step "+(i+1)+" needs an instruction, expected result, and verification method.");}
 if(issues.length)return {accepted:false,issues};
 const steps=trace.steps.map(s=>({id:clean(s.id,60),instruction:clean(s.instruction,800),expectedResult:clean(s.expectedResult,400),verification:clean(s.verification,400),effect:s.effect}));
 const prerequisites=[...new Set((trace.prerequisites||[]).map(v=>clean(v,180)).filter(Boolean))].slice(0,20);
 const evidenceRefs=[...new Set(trace.evidenceRefs.map(v=>clean(v,240)).filter(Boolean))].slice(0,20);
 const requiredChecks=[...new Set(passed)].slice(0,20);
 const triggers=[...new Set(task.toLowerCase().match(/[a-z0-9]{3,}/g)||[])].slice(0,12);
 const canonical=JSON.stringify({task:slug(task),objective,steps,prerequisites});let hash=2166136261;
 for(let i=0;i<canonical.length;i++)hash=Math.imul(hash^canonical.charCodeAt(i),16777619);
 const id="skill-"+(slug(task).slice(0,36)||"verified-task")+"-"+(hash>>>0).toString(16).padStart(8,"0");
 return {accepted:true,capability:{schemaVersion:1,id,name:clean(task,120),objective,triggers,prerequisites,steps,requiredChecks,requiresHumanApproval:steps.some(s=>s.effect!=="read"),provenance:{evidenceRefs,passedChecks:requiredChecks}}};
}
export function capabilityExecutionGate(capability:CompiledCapability,approvals:readonly string[]){
 if(!capability.requiresHumanApproval)return {allowed:true as const,reason:"Read-only procedure."};
 return approvals.includes(capability.id)?{allowed:true as const,reason:"Explicit capability approval present."}:{allowed:false as const,reason:"This procedure can write data or affect external systems; explicit approval is required."};
}
