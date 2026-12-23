import { describe,expect,it } from 'vitest';
import { analyzeWorldModel,getWorldScenario,listCausalEdges,listWorldVariables,recordProjectRunOutcome,recordWorldObservation,simulateWorldScenario,upsertCausalEdge,upsertWorldVariable,worldModelStatus } from './agent-world-model';

const projectId='world-model-test-'+Date.now();
const scope={scopeType:'project' as const,scopeId:projectId};

describe('world model and causal reasoning',()=>{
 it('persists scoped variables and simulates downstream effects of interventions',()=>{
  upsertWorldVariable({...scope,key:'test.input',label:'Input level',description:'Controlled input variable.',value:10,unit:'units',confidence:0.95,source:'test_observation'});
  upsertWorldVariable({...scope,key:'test.output',label:'Output level',description:'Output affected by input.',value:100,unit:'units',confidence:0.9,source:'test_observation'});
  upsertWorldVariable({...scope,key:'test.final',label:'Final result',description:'A downstream outcome affected by output.',value:500,unit:'units',confidence:0.95,source:'test_observation'});
  upsertCausalEdge({...scope,causeKey:'test.input',effectKey:'test.output',coefficient:2,mechanism:'Each input unit above baseline adds two output units.',confidence:0.9,evidenceRef:'test:known-effect'});
  upsertCausalEdge({...scope,causeKey:'test.output',effectKey:'test.final',coefficient:0.5,mechanism:'Each output unit above baseline adds half a final-result unit.',confidence:0.9,evidenceRef:'test:downstream-effect'});
  const scenario=simulateWorldScenario({...scope,title:'Increase input',interventions:[{key:'test.input',value:12}]});
  expect(scenario.predictions.find((p:any)=>p.variable_key==='test.output')?.predicted_value).toBe(104);
  expect(scenario.predictions.find((p:any)=>p.variable_key==='test.final')?.predicted_value).toBe(502);
  expect(getWorldScenario(scenario.id)?.interventions).toEqual([{key:'test.input',value:12}]);
  const alternative=simulateWorldScenario({...scope,title:'Reduce input',interventions:[{key:'test.input',value:8}]});
  expect(alternative.predictions.find((p:any)=>p.variable_key==='test.output')?.predicted_value).toBe(96);
  expect(alternative.predictions.find((p:any)=>p.variable_key==='test.final')?.predicted_value).toBe(498);
  expect(scenario.predictions.find((p:any)=>p.variable_key==='test.output')?.predicted_value).not.toBe(alternative.predictions.find((p:any)=>p.variable_key==='test.output')?.predicted_value);
  expect(analyzeWorldModel(scope).leverageOpportunities.some((item:any)=>item.key==='test.input')).toBe(true);
  expect(analyzeWorldModel(scope).dependencyMap.find((item:any)=>item.key==='test.final')?.upstreamDependencies).toEqual(expect.arrayContaining(['test.input','test.output']));
 });
 it('compares predictions with observations and records calibration without silently changing coefficients',()=>{
  const result=recordWorldObservation({...scope,key:'test.output',value:105,unit:'units',source:'test_measurement',sourceRef:'test:actual'});
  expect(result.comparisons.some((c:any)=>c.absoluteError===1)).toBe(true);
  const edge=listCausalEdges(scope).find((e:any)=>e.effect_key==='test.output') as any;
  expect(edge.evaluation_count).toBeGreaterThan(0);
  expect(edge.coefficient).toBe(2);
  expect(edge.mean_abs_error).toBeGreaterThan(0);
 });
 it('rejects cyclic causal graphs and unknown intervention variables',()=>{
  expect(()=>upsertCausalEdge({...scope,causeKey:'test.output',effectKey:'test.input',coefficient:1,mechanism:'Would create a cycle.'})).toThrow(/cycle/i);
  expect(()=>simulateWorldScenario({...scope,title:'Invalid intervention',interventions:[{key:'missing.variable',value:1}]})).toThrow(/unknown intervention/i);
 });
 it('records project run outcomes only for explicitly modelled variables',()=>{
  upsertWorldVariable({...scope,key:'project.run.success',label:'Run success',description:'Whether the project run passed verification.',value:0.5,unit:'boolean',source:'test_setup'});
  const results=recordProjectRunOutcome(projectId,'test-run-1',true,0);
  expect(results).toHaveLength(1);
  expect((listWorldVariables(scope).find((v:any)=>v.variable_key==='project.run.success') as any).value).toBe(1);
  expect(worldModelStatus(scope).variables).toBeGreaterThanOrEqual(3);
 });
});
