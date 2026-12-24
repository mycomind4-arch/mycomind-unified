import { describe, expect, it } from 'vitest';
import { calculateBusinessCapacity, calculateLoanAmortization, calculateOfferMargin, calculateProblemPriority, calculateTrueRate, evaluateFundFlowOpportunity, evaluateProofVerdict, evaluateWorkflowGate, forecastCash, forecastPipeline, searchPromptPacks, validatePackCatalog, type PromptPackRecord } from './index';

const pack: PromptPackRecord = { id:'sample-pack', name:'Sample Pack', domain:'operations', status:'recovered', description:'A test pack.', sourceNotes:'Verified sample.', workflow:['intake','review'], safety:['human approval'], skillInstalled:true };

describe('prompt pack catalog', () => {
  it('validates unique IDs and rejects pointer-only installed skills', () => {
    expect(validatePackCatalog([pack])).toEqual([]);
    expect(validatePackCatalog([{ ...pack, status:'pointer_only' }])).toContain('Record 1: pointer-only material cannot be installed as an operational skill.');
    expect(validatePackCatalog([pack, pack]).some(issue => issue.includes('duplicate id'))).toBe(true);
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
