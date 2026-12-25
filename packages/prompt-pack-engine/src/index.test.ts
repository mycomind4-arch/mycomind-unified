import { describe, expect, it } from 'vitest';
import { auditPromptPackQuality, calculateMarketingCampaignMetrics, evaluateNicheOpportunity, calculateAcquireFlowSde, evaluateAcquireFlowTriage, calculateBusinessCapacity, calculateLoanAmortization, calculateOfferMargin, calculateProblemPriority, calculateTrueRate, evaluateFundFlowOpportunity, evaluateProofVerdict, evaluateWorkflowGate, forecastCash, forecastPipeline, searchPromptPacks, validatePackCatalog, type PromptPackRecord } from './index';

const pack: PromptPackRecord = { id:'sample-pack', name:'Sample Pack', domain:'operations', status:'recovered', description:'A test pack.', sourceNotes:'Verified sample.', workflow:['intake','review'], safety:['human approval'], skillInstalled:true };

describe('prompt pack catalog', () => {
  it('validates unique IDs and rejects pointer-only installed skills', () => {
    expect(validatePackCatalog([pack])).toEqual([]);
    expect(validatePackCatalog([{ ...pack, status:'pointer_only' }])).toContain('Record 1: pointer-only material cannot be installed as an operational skill.');
    expect(validatePackCatalog([pack, pack]).some(issue => issue.includes('duplicate id'))).toBe(true);
    expect(validatePackCatalog([{ ...pack, sourceFiles:['../outside.md'] }])).toContain('Record 1: sourceFiles must contain safe relative paths.');
    expect(validatePackCatalog([{ ...pack, sourceFiles:['MailaPDF-Prompt-Library/01_NOTICE_RESPOND.md'] }])).toEqual([]);
    expect(validatePackCatalog([{ ...pack, status:'reconstructed', sourceRecoveryStatus:'pointer_only', specFile:'SAMPLE-RECONSTRUCTION.md', sourceNotes:'Newly authored, not original source material.' }])).toEqual([]);
    expect(validatePackCatalog([{ ...pack, status:'reconstructed', sourceRecoveryStatus:'pointer_only', sourceNotes:'Newly authored, not original source material.' }])).toContain('Record 1: reconstructed records require a separately stored reconstruction specification.');
  });
  it('searches every term and respects the result limit', () => {
    expect(searchPromptPacks([pack], 'sample operations')).toHaveLength(1);
    expect(searchPromptPacks([pack], 'missing')).toHaveLength(0);
  });
});

describe('workflow gates', () => {
  it('blocks missing checks, evidence and approval', () => {
    const result = evaluateWorkflowGate({ requiredChecks:['source','validation'], passedChecks:['source'], evidenceRefs:[], humanApprovalRequired:true });
    expect(result.status).toBe('blocked');
    expect(result.missingChecks).toEqual(['validation']);
    expect(result.missingEvidence).toBe(true);
    expect(result.approvalPending).toBe(true);
  });
  it('opens only after all declared checks and approval are present', () => {
    expect(evaluateWorkflowGate({ requiredChecks:['source'], passedChecks:['source'], evidenceRefs:['file:1'], humanApprovalRequired:true, humanApproved:true }).status).toBe('ready');
  });
});

describe('source-defined deterministic engines', () => {
  it('calculates the Ruthless Problem Solver arithmetic mean', () => {
    expect(calculateProblemPriority({ urgency:8, severity:6, costOfInaction:9, leveragePotential:5 }).score).toBe(7);
    expect(() => calculateProblemPriority({ urgency:0, severity:6, costOfInaction:9, leveragePotential:5 })).toThrow(RangeError);
  });
  it('holds when proof is missing, rather than killing by default', () => {
    expect(evaluateProofVerdict({ evidenceComplete:false, winConditionMet:null, completedAction:false }).state).toBe('needs-evidence');
  });
  it('supports evidence-led pivot and kill states', () => {
    expect(evaluateProofVerdict({ evidenceComplete:true, winConditionMet:false, completedAction:true, pivotEvidence:true }).verdict).toBe('PIVOT');
    expect(evaluateProofVerdict({ evidenceComplete:true, winConditionMet:false, completedAction:true, evidenceContradictsThesis:true }).verdict).toBe('KILL');
  });
  it('calculates zero-rate and fixed-rate amortization transparently', () => {
    expect(calculateLoanAmortization({ principal:12000, annualRatePct:0, termMonths:12 }).monthlyPayment).toBe(1000);
    const result = calculateLoanAmortization({ principal:100000, annualRatePct:6, termMonths:360, paymentsMade:12 });
    expect(result.monthlyPayment).toBeCloseTo(599.55, 2);
    expect(result.remainingBalance).toBeLessThan(100000);
  });
});


describe('source-grounded business and funding engines', () => {
  it('calculates Self-Employed Edge billable capacity and true floor rate', () => {
    const capacity = calculateBusinessCapacity({ workingHoursPerWeek:40, nonBillableHoursPerWeek:15, workingWeeksPerYear:48 });
    expect(capacity.annualBillableHours).toBe(1200);
    const rate = calculateTrueRate({ annualOwnerCompensation:60000, annualOperatingCosts:12000, annualReserveTarget:6000, workingHoursPerWeek:40, nonBillableHoursPerWeek:15, workingWeeksPerYear:48 });
    expect(rate.requiredAnnualRevenue).toBe(78000);
    expect(rate.minimumHourlyRate).toBe(65);
    expect(() => calculateTrueRate({ annualOwnerCompensation:60000, annualOperatingCosts:12000, annualReserveTarget:6000, workingHoursPerWeek:40, nonBillableHoursPerWeek:40, workingWeeksPerYear:48 })).toThrow(RangeError);
  });
  it('uses cents for offer margin and allows a loss to be visible', () => {
    expect(calculateOfferMargin({ price:100.10, directDeliveryCosts:60.05 })).toMatchObject({ grossProfit:40.05, grossMarginPct:40.01 });
    expect(calculateOfferMargin({ price:100, directDeliveryCosts:120 }).grossProfit).toBe(-20);
  });
  it('requires factor evidence and human confirmation in FundFlow', () => {
    const factors = { missionFit:3, relationshipAccess:2, organizationalCapacity:3, financialEfficiency:2, strategicImportance:3 };
    const evidenceRefs = { missionFit:'rfp:p1', relationshipAccess:'note:2', organizationalCapacity:'capacity:3', financialEfficiency:'cost:4', strategicImportance:'plan:5' };
    const result = evaluateFundFlowOpportunity({ category:'aligned-foundation', factors, evidenceRefs, humanConfirmed:true });
    expect(result.total).toBe(13);
    expect(result.recommendation).toBe('PURSUE_REVIEW');
    expect(evaluateFundFlowOpportunity({ category:'aligned-foundation', factors, evidenceRefs, humanConfirmed:true, hardKillFlags:['Eligibility not met'] }).recommendation).toBe('HOLD_FOR_HARD_KILL_REVIEW');
    expect(() => evaluateFundFlowOpportunity({ category:'aligned-foundation', factors, evidenceRefs:{...evidenceRefs,missionFit:''}, humanConfirmed:true })).toThrow();
    expect(() => evaluateFundFlowOpportunity({ category:'aligned-foundation', factors, evidenceRefs, humanConfirmed:false })).toThrow();
  });
  it('forecasts pipeline using only declared probability inputs', () => {
    const result = forecastPipeline({ opportunities:[{id:'a',value:10000,probabilityPct:25,probabilityBasis:'user-entered'},{id:'b',value:5000,probabilityPct:50,probabilityBasis:'historical',evidenceRef:'history:2025'}] });
    expect(result.totalPipelineValue).toBe(15000);
    expect(result.weightedExpectedValue).toBe(5000);
    expect(() => forecastPipeline({ opportunities:[{id:'b',value:5000,probabilityPct:50,probabilityBasis:'historical'}] })).toThrow();
  });
  it('forecasts dated cash movements in order and shows negative balances', () => {
    const result = forecastCash({ openingCash:1000, entries:[{id:'out',date:'2027-01-03',direction:'outflow',amount:1500},{id:'in',date:'2027-01-02',direction:'inflow',amount:250}] });
    expect(result.closingCash).toBe(-250);
    expect(result.lowestProjectedBalance).toBe(-250);
    expect(result.timeline[0].id).toBe('in');
    expect(() => forecastCash({ openingCash:1000, entries:[{id:'bad',date:'2027-02-30',direction:'inflow',amount:10}] })).toThrow();
  });
});


describe('source-grounded AcquireFlow engines', () => {
  it('normalizes SDE using only verified, evidence-backed, non-duplicated adjustments', () => {
    const result=calculateAcquireFlowSde({startingEarnings:100000,startingBasis:'net-profit',currency:'USD',adjustments:[
      {id:'owner-pay',label:'Owner salary and benefits',direction:'addback',category:'owner-compensation',amount:60000,verified:true,evidenceRef:'payroll:1'},
      {id:'car',label:'Personal vehicle expense',direction:'addback',category:'personal-expense',amount:5000,verified:false,evidenceRef:'ledger:2'},
      {id:'manager',label:'Replacement manager salary',direction:'subtraction',category:'replacement-manager',amount:30000,verified:true,evidenceRef:'market:3'},
      {id:'rent',label:'Rent already reflected in SDE',direction:'subtraction',category:'market-rent',amount:10000,verified:true,evidenceRef:'lease:4',alreadyIncluded:true}
    ]});
    expect(result.normalizedSde).toBe(130000);
    expect(result.totalVerifiedAddbacks).toBe(60000);
    expect(result.totalVerifiedSubtractions).toBe(30000);
    expect(result.flags).toContain('ADDBACKS_EXCEED_40_PERCENT_OF_STATED_PROFIT');
    expect(result.excludedAdjustments).toHaveLength(2);
  });
  it('requires unique adjustment IDs and rejects missing evidence from included totals', () => {
    expect(()=>calculateAcquireFlowSde({startingEarnings:100000,startingBasis:'net-profit',adjustments:[
      {id:'x',label:'Unsupported',direction:'addback',category:'other',amount:1000,verified:true}
    ]})).not.toThrow();
    const result=calculateAcquireFlowSde({startingEarnings:100000,startingBasis:'net-profit',adjustments:[
      {id:'x',label:'Unsupported',direction:'addback',category:'other',amount:1000,verified:true}
    ]});
    expect(result.normalizedSde).toBe(100000);
    expect(result.excludedAdjustments[0].reason).toContain('Evidence reference is missing');
    expect(()=>calculateAcquireFlowSde({startingEarnings:100000,startingBasis:'net-profit',adjustments:[
      {id:'x',label:'A',direction:'addback',category:'other',amount:1,verified:true,evidenceRef:'a'},
      {id:'x',label:'B',direction:'addback',category:'other',amount:1,verified:true,evidenceRef:'b'}
    ]})).toThrow('unique non-empty ID');
  });
  it('calculates evidence-backed triage and keeps illustrative multiple flags separate from the verdict', () => {
    const result=evaluateAcquireFlowTriage({askingPrice:500000,statedSde:100000,sellerArchetype:'weary-operator',sellerArchetypeEvidenceRef:'interview:1',
      scores:{sellerMotivation:3,financialPlausibility:3,ownerDependency:2,customerConcentration:2,industryTrend:2},
      scoreEvidenceRefs:{sellerMotivation:'call:1',financialPlausibility:'pnl:1',ownerDependency:'ops:1',customerConcentration:'sales:1',industryTrend:'market:1'}});
    expect(result.totalScore).toBe(12);
    expect(result.impliedSdeMultiple).toBe(5);
    expect(result.flags).toContain('ASKING_MULTIPLE_ABOVE_CONFIGURED_ILLUSTRATIVE_THRESHOLD');
    expect(result.recommendation).toBe('PURSUE_REVIEW');
    expect(result.requiresHumanDecision).toBe(true);
  });
  it('holds for missing seller evidence and flags verified hard-kill conditions for human review', () => {
    const base={askingPrice:null,statedSde:null,sellerArchetype:'unknown' as const,
      scores:{sellerMotivation:2,financialPlausibility:2,ownerDependency:2,customerConcentration:2,industryTrend:2},
      scoreEvidenceRefs:{sellerMotivation:'a',financialPlausibility:'b',ownerDependency:'c',customerConcentration:'d',industryTrend:'e'}};
    expect(evaluateAcquireFlowTriage(base).recommendation).toBe('HOLD_FOR_EVIDENCE');
    expect(evaluateAcquireFlowTriage({...base,hardKillFlags:[{id:'fraud',label:'Verified material misrepresentation',verified:true,evidenceRef:'diligence:7'}]}).recommendation).toBe('KILL_REVIEW');
  });
});


describe('reconstructed prompt-pack support engines', () => {
  it('requires evidence and owner confirmation for niche opportunity scoring', () => {
    const factors={problemUrgency:4,willingnessToPay:4,reachability:3,differentiation:4,deliveryFeasibility:4,evidenceQuality:4};
    const evidenceRefs={problemUrgency:'interview:1',willingnessToPay:'preorder:2',reachability:'channel:3',differentiation:'competitor:4',deliveryFeasibility:'cost:5',evidenceQuality:'sample:6'};
    const result=evaluateNicheOpportunity({factors,evidenceRefs,ownerConfirmed:true});
    expect(result.total).toBe(23);
    expect(result.status).toBe('DESIGN_SMALL_VALIDATION_PILOT');
    expect(result.requiresHumanDecision).toBe(true);
    expect(()=>evaluateNicheOpportunity({factors,evidenceRefs,ownerConfirmed:false})).toThrow();
    expect(()=>evaluateNicheOpportunity({factors,evidenceRefs:{...evidenceRefs,willingnessToPay:''},ownerConfirmed:true})).toThrow();
  });
  it('calculates campaign metrics without inventing denominators or causal claims', () => {
    const result=calculateMarketingCampaignMetrics({spend:500,impressions:10000,clicks:400,leads:40,customers:8,attributedRevenue:2400});
    expect(result.clickThroughRatePct).toBe(4);
    expect(result.customerAcquisitionCost).toBe(62.5);
    expect(result.returnOnAdSpend).toBe(4.8);
    expect(calculateMarketingCampaignMetrics({spend:0,impressions:0,clicks:0,leads:0,customers:0,attributedRevenue:0}).clickThroughRatePct).toBeNull();
    expect(()=>calculateMarketingCampaignMetrics({spend:100,impressions:-1,clicks:0,leads:0,customers:0,attributedRevenue:0})).toThrow();
  });
  it('blocks prompt packs with missing critical checks or evidence', () => {
    const checks={uniquePromptIds:true,sourceProvenance:true,licenseRecorded:true,inputOutputContracts:true,prerequisitesDefined:true,safetyBoundaries:true,examplesIncluded:true,acceptanceTests:true,versioning:true,ownerReview:true};
    const evidenceRefs={uniquePromptIds:'ids',sourceProvenance:'source',licenseRecorded:'license',inputOutputContracts:'schema',prerequisitesDefined:'gates',safetyBoundaries:'policy',examplesIncluded:'examples',acceptanceTests:'tests',versioning:'versions',ownerReview:'approval'};
    expect(auditPromptPackQuality({checks,evidenceRefs}).status).toBe('READY_FOR_OWNER_STAGING');
    const blocked=auditPromptPackQuality({checks:{...checks,licenseRecorded:false},evidenceRefs});
    expect(blocked.status).toBe('NEEDS_WORK');
    expect(blocked.canActivate).toBe(false);
  });
});
