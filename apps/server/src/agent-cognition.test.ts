import { describe,it,expect } from 'vitest';
import { createCognitionNode,linkCognitionNodes,getCognitionNode,searchCognition,buildCognitionContext,cognitionStatus } from './agent-cognition';

describe('shared cognitive workspace',()=>{
 it('stores provenance-labelled claims and evidence and retrieves relevant records',()=>{
  const claim=createCognitionNode({kind:'claim',title:'Local memory supports project continuity',content:'The agent can retrieve project decisions from its local memory store.',confidence:'inferred',scopeType:'global',source:'unit_test'});
  const evidence=createCognitionNode({kind:'evidence',title:'Memory retrieval test passed',content:'A focused test confirmed retrieval of the stored memory record.',confidence:'verified',scopeType:'global',source:'unit_test',sourceRef:'test:memory-retrieval'});
  expect(linkCognitionNodes({fromId:claim.id,toId:evidence.id,relation:'supports'})).toBeTruthy();
  expect(getCognitionNode(claim.id)?.links).toHaveLength(1);
  expect(searchCognition('project continuity memory').length).toBeGreaterThan(0);
  expect(buildCognitionContext('project continuity memory')).toContain('confidence');
  expect(buildCognitionContext('project continuity memory')).toContain('supports');
 });
 it('rejects missing endpoints and redacts credential-like values',()=>{
  const node=createCognitionNode({kind:'observation',title:'Credential test',content:'api_key=sk-12345678901234567890 should not persist',confidence:'unverified',scopeType:'global',source:'unit_test'});
  expect(node.content).not.toContain('sk-12345678901234567890');
  expect(()=>linkCognitionNodes({fromId:node.id,toId:'missing',relation:'supports'})).toThrow();
 });
 it('requires scope identifiers for scoped records',()=>{
  expect(()=>createCognitionNode({kind:'goal',title:'Scoped goal',content:'A scoped goal.',confidence:'confirmed',scopeType:'project',source:'unit_test'})).toThrow();
  expect(cognitionStatus()).toHaveProperty('nodes');
 });
});
