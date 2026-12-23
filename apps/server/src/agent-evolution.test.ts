import { afterEach, describe, expect, it } from 'vitest';
import { sqlite } from './db';
import { adaptAgentOperatingProfile, buildAgentEvolutionContext, decideAgentArchitectureProposal, getAgentSelfModel, listAgentCapabilities, proposeAgentArchitectureChange, recordAgentArchitectureExperiment } from './agent-evolution';

const proposalIds:string[]=[];
const experimentIds:string[]=[];
const initialModel=getAgentSelfModel();
afterEach(()=>{
  for(const id of proposalIds.splice(0)) sqlite.prepare('DELETE FROM agent_architecture_proposals WHERE id=?').run(id);
  for(const id of experimentIds.splice(0)) sqlite.prepare('DELETE FROM agent_architecture_experiments WHERE id=?').run(id);
  sqlite.prepare("UPDATE agent_self_model SET purpose=?,architecture_json=?,operating_profile_json=?,revision=?,updated_at=? WHERE id='mycomind'").run(initialModel.purpose,JSON.stringify(initialModel.architecture),JSON.stringify(initialModel.operatingProfile),initialModel.revision,initialModel.updatedAt);
});

describe('MycoMind self-model and architecture evolution',()=>{
  it('exposes a persistent self-model and labels unavailable capabilities honestly',()=>{
    const model=getAgentSelfModel();
    expect(model.name).toBe('MycoMind');
    expect(model.operatingProfile.verificationIntensity).toBeGreaterThan(0.8);
    const capabilities=listAgentCapabilities() as Array<{id:string;status:string}>;
    expect(capabilities.find(item=>item.id==='memory.local.sqlite')?.status).toBe('available');
    expect(capabilities.find(item=>item.id==='computer.local')?.status).toBe('planned');
  });
  it('records architecture proposals but never silently approves them',()=>{
    const proposal=proposeAgentArchitectureChange({title:'Test adaptive planning',rationale:'A measured strategy change may improve verified completion.',changeType:'prompt_strategy',risk:'low',patch:{planningDepth:0.8}});
    proposalIds.push(proposal.id);
    expect(proposal.status).toBe('proposed');
    expect(decideAgentArchitectureProposal(proposal.id,'approved',{checks:['unit tests passed']} )?.status).toBe('approved');
    expect(()=>decideAgentArchitectureProposal(proposal.id,'rejected')).toThrow(/pending/);
  });
  it('stores falsifiable architecture experiments with evidence and outcomes',()=>{
    const experiment=recordAgentArchitectureExperiment({hypothesis:'Deeper planning improves multi-step task completion.',baseline:{successRate:0.5},candidate:{successRate:0.7},observations:{sampleSize:10},outcome:'supported',evidenceRef:'benchmark:planning-v1'});
    experimentIds.push(experiment.id);
    expect(experiment.outcome).toBe('supported');
    expect(experiment.evidenceRef).toBe('benchmark:planning-v1');
  });
  it('allows small evidence-backed strategy adaptations but rejects unverified or large changes',()=>{
    const before=getAgentSelfModel();
    expect(()=>adaptAgentOperatingProfile({dimension:'exploration',delta:0.2,evidenceRef:'benchmark:x',verifiedOutcome:true})).toThrow(/between -0.05 and \+0.05/);
    expect(()=>adaptAgentOperatingProfile({dimension:'exploration',delta:0.03,evidenceRef:'',verifiedOutcome:true})).toThrow(/verified outcome and evidence/);
    const result=adaptAgentOperatingProfile({dimension:'exploration',delta:0.03,evidenceRef:'benchmark:exploration-v1',verifiedOutcome:true});
    expect(result.operatingProfile.exploration).toBeCloseTo(before.operatingProfile.exploration+0.03);
    expect(result.revision).toBe(before.revision+1);
  });
  it('gives the live agent a self-evolution protocol and honest capability map',()=>{
    const context=buildAgentEvolutionContext('Invent a new research workflow.');
    expect(context).toContain('MYCOMIND SELF-MODEL & EVOLUTION PROTOCOL');
    expect(context).toContain('falsifiable hypothesis');
    expect(context).toContain('Known gaps');
    expect(context).toContain('explicit owner approval');
  });
});
