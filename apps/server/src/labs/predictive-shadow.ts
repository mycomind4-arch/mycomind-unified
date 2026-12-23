/** Deterministic local outcome estimator. No model calls and no action execution. */
export type ShadowImpact="low"|"moderate"|"high"|"critical";
export type ActionTrace={actionKey:string;contextTags?:string[];success:boolean;failureReason?:string;observedAt?:string};
export type ShadowPrediction={actionKey:string;successProbability:number;confidence:number;sampleCount:number;riskScore:number;riskLevel:"low"|"moderate"|"high"|"critical";knownFailureModes:string[];recommendation:"proceed"|"verify_first"|"require_approval"|"do_not_auto_execute"};
const impactWeight:Record<ShadowImpact,number>={low:0.5,moderate:1,high:1.6,critical:2.5};
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
export function predictActionOutcome(input:{actionKey:string;contextTags?:string[];impact:ShadowImpact;history:readonly ActionTrace[]}):ShadowPrediction{
 if(!input.actionKey.trim())throw new Error("An action key is required.");
 const tags=new Set((input.contextTags||[]).map(t=>t.toLowerCase()));
 const matching=input.history.filter(t=>t.actionKey===input.actionKey);
 const contextual=matching.map(trace=>{const traceTags=new Set((trace.contextTags||[]).map(t=>t.toLowerCase()));const overlap=[...tags].filter(t=>traceTags.has(t)).length;return {trace,weight:tags.size?(overlap?1+overlap/tags.size:0.35):1};});
 const successes=contextual.reduce((n,x)=>n+(x.trace.success?x.weight:0),0);
 const failures=contextual.reduce((n,x)=>n+(!x.trace.success?x.weight:0),0);
 const successProbability=(successes+1)/(successes+failures+2); // Beta(1,1) prior
 const sampleCount=matching.length,confidence=clamp(sampleCount/(sampleCount+4),0,0.95);
 const riskScore=Math.round((1-successProbability)*impactWeight[input.impact]*40*(0.5+confidence/2)*100)/100;
 const riskLevel=input.impact==="critical"?"critical":riskScore>=45?"high":riskScore>=20?"moderate":"low";
 const knownFailureModes=[...new Set(contextual.filter(x=>!x.trace.success&&x.trace.failureReason).map(x=>x.trace.failureReason!.slice(0,240)))].slice(0,8);
 const recommendation=input.impact==="critical"?"do_not_auto_execute":input.impact==="high"&&sampleCount<5?"require_approval":riskLevel==="high"?"require_approval":confidence<0.5||riskLevel==="moderate"?"verify_first":"proceed";
 return {actionKey:input.actionKey,successProbability:Math.round(successProbability*1000)/1000,confidence:Math.round(confidence*1000)/1000,sampleCount,riskScore,riskLevel,knownFailureModes,recommendation};
}
export function scorePrediction(predictedSuccessProbability:number,actualSuccess:boolean){
 if(!Number.isFinite(predictedSuccessProbability)||predictedSuccessProbability<0||predictedSuccessProbability>1)throw new Error("Predicted probability must be between 0 and 1.");
 const error=predictedSuccessProbability-(actualSuccess?1:0);
 return {brierScore:Math.round(error*error*10000)/10000,absoluteError:Math.round(Math.abs(error)*10000)/10000};
}
export function summarizeCalibration(samples:readonly {predictedSuccessProbability:number;actualSuccess:boolean}[]){
 if(!samples.length)return {sampleCount:0,meanBrierScore:null as number|null,meanAbsoluteError:null as number|null};
 const scored=samples.map(s=>scorePrediction(s.predictedSuccessProbability,s.actualSuccess));
 return {sampleCount:scored.length,meanBrierScore:Math.round(scored.reduce((n,s)=>n+s.brierScore,0)/scored.length*10000)/10000,meanAbsoluteError:Math.round(scored.reduce((n,s)=>n+s.absoluteError,0)/scored.length*10000)/10000};
}
