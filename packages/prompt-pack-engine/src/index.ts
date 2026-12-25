export type PackStatus = 'recovered' | 'source_bounded' | 'partial' | 'reconstructed' | 'pointer_only' | 'review_required';
export type PromptPackRecord = {
  id: string;
  name: string;
  domain: string;
  status: PackStatus;
  sourceRecoveryStatus?: PackStatus;
  description: string;
  sourceNotes: string;
  workflow: string[];
  safety: string[];
  promptCount?: number | null;
  specFile?: string;
  dossierFile?: string;
  sourceFiles?: string[];
  skillInstalled?: boolean;
  engineIds?: string[];
  toolNames?: string[];
};

export function validatePackCatalog(records: readonly PromptPackRecord[]): string[] {
  const issues: string[] = [];
  const ids = new Set<string>();
  for (const [index, record] of records.entries()) {
    const prefix = `Record ${index + 1}`;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(record.id || '')) issues.push(`${prefix}: invalid id.`);
    if (ids.has(record.id)) issues.push(`${prefix}: duplicate id ${record.id}.`);
    ids.add(record.id);
    if (!record.name?.trim() || !record.domain?.trim() || !record.description?.trim()) issues.push(`${prefix}: name, domain and description are required.`);
    if (!['recovered','source_bounded','partial','reconstructed','pointer_only','review_required'].includes(record.status)) issues.push(`${prefix}: invalid source status.`);
    if (!Array.isArray(record.workflow) || !Array.isArray(record.safety)) issues.push(`${prefix}: workflow and safety must be arrays.`);
    if (record.promptCount != null && (!Number.isInteger(record.promptCount) || record.promptCount < 0)) issues.push(`${prefix}: promptCount must be a non-negative integer.`);
    for (const file of [record.specFile, record.dossierFile]) {
      if (file && (file.startsWith('/') || file.split(/[\/]/).some(part => part === '..' || part === '.'))) issues.push(`${prefix}: source filenames must be relative basenames.`);
    }
    if (record.sourceFiles !== undefined && !Array.isArray(record.sourceFiles)) issues.push(`${prefix}: sourceFiles must be an array of relative paths.`);
    for (const file of record.sourceFiles || []) {
      if (typeof file !== 'string' || !file.trim() || file.startsWith('/') || file.split(/[\\/]/).some(part => !part || part === '..' || part === '.')) issues.push(`${prefix}: sourceFiles must contain safe relative paths.`);
    }
    if (record.status === 'reconstructed' && record.sourceRecoveryStatus !== 'pointer_only') issues.push('Record '+(index+1)+': reconstructed records must preserve their original pointer-only recovery status.');
    if (record.status === 'reconstructed' && !record.specFile) issues.push('Record '+(index+1)+': reconstructed records require a separately stored reconstruction specification.');
    if (record.status === 'reconstructed' && !/not original|not a recovered/i.test(record.sourceNotes)) issues.push('Record '+(index+1)+': reconstructed records must disclose that the source is not original.');
    if (record.skillInstalled && record.status === 'pointer_only') issues.push(`${prefix}: pointer-only material cannot be installed as an operational skill.`);
  }
  return issues;
}

export function searchPromptPacks(records: readonly PromptPackRecord[], query: string, limit = 20): PromptPackRecord[] {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const bounded = Math.max(1, Math.min(100, Math.floor(limit)));
  if (!terms.length) return [...records].slice(0, bounded);
  return records.filter(record => {
    const haystack = [record.id, record.name, record.domain, record.description, record.sourceNotes, ...(record.sourceFiles || []), ...record.workflow].join(' ').toLowerCase();
    return terms.every(term => haystack.includes(term));
  }).slice(0, bounded);
}

export function evaluateWorkflowGate(input: {
  requiredChecks: readonly string[];
  passedChecks: readonly string[];
  evidenceRefs: readonly string[];
  requireEvidence?: boolean;
  humanApprovalRequired?: boolean;
  humanApproved?: boolean;
}) {
  const passed = new Set(input.passedChecks);
  const missingChecks = [...new Set(input.requiredChecks)].filter(check => !passed.has(check));
  const missingEvidence = input.requireEvidence !== false && input.evidenceRefs.length === 0;
  const approvalPending = !!input.humanApprovalRequired && !input.humanApproved;
  const reasons = [
    ...(missingChecks.length ? [`Required checks not passed: ${missingChecks.join(', ')}`] : []),
    ...(missingEvidence ? ['At least one evidence reference is required.'] : []),
    ...(approvalPending ? ['Explicit human approval is still required.'] : [])
  ];
  return {
    status: reasons.length ? 'blocked' as const : 'ready' as const,
    missingChecks,
    missingEvidence,
    approvalPending,
    reasons
  };
}

export function calculateProblemPriority(input: {
  urgency: number;
  severity: number;
  costOfInaction: number;
  leveragePotential: number;
}) {
  const values = [input.urgency, input.severity, input.costOfInaction, input.leveragePotential];
  if (values.some(value => !Number.isFinite(value) || value < 1 || value > 10)) {
    throw new RangeError('Each impact dimension must be a finite number from 1 to 10.');
  }
  const score = values.reduce((sum, value) => sum + value, 0) / values.length;
  return { score: Number(score.toFixed(2)), method: 'arithmetic_mean', dimensions: { ...input }, interpretation: 'Heuristic prioritization aid, not an objective measurement.' };
}

export type ProofVerdictInput = {
  evidenceComplete: boolean;
  winConditionMet: boolean | null;
  completedAction: boolean;
  evidenceContradictsThesis?: boolean;
  downsideUnacceptable?: boolean;
  repeatedFailure?: boolean;
  pivotEvidence?: boolean;
  progressCredible?: boolean;
};
export function evaluateProofVerdict(input: ProofVerdictInput) {
  if (input.downsideUnacceptable || input.evidenceContradictsThesis || input.repeatedFailure) {
    return { verdict: 'KILL' as const, state: 'decision-ready' as const, reason: input.downsideUnacceptable ? "Downside is outside the user's declared acceptable boundary." : input.evidenceContradictsThesis ? 'Available evidence directly contradicts the declared thesis.' : 'Repeated attempts have failed to produce the required proof after reasonable review.', requiresHumanReview: true };
  }
  if (!input.evidenceComplete || input.winConditionMet === null) {
    return { verdict: 'HOLD' as const, state: 'needs-evidence' as const, reason: 'Evidence or the predeclared win condition is incomplete. Gather the missing information before judging the thesis.', requiresHumanReview: false };
  }
  if (input.winConditionMet) {
    return { verdict: 'HOLD' as const, state: 'win-condition-met' as const, reason: 'The predeclared win condition is met. Review sustainability and decide whether to continue or close the cycle.', requiresHumanReview: false };
  }
  if (input.completedAction && input.pivotEvidence) {
    return { verdict: 'PIVOT' as const, state: 'pivot-supported' as const, reason: 'The action was completed, the intended win was missed, and evidence supports changing the thesis or execution path.', requiresHumanReview: true };
  }
  if (input.progressCredible) {
    return { verdict: 'HOLD' as const, state: 'progress-review' as const, reason: 'Progress is credible but the win condition is not yet met. Review the evidence and adjust the next checkpoint.', requiresHumanReview: false };
  }
  return { verdict: 'HOLD' as const, state: 'needs-evidence' as const, reason: 'The evidence does not yet justify a pivot or kill decision. Gather more relevant proof.', requiresHumanReview: false };
}

export function calculateLoanAmortization(input: {
  principal: number;
  annualRatePct: number;
  termMonths: number;
  paymentsMade?: number;
}) {
  const { principal, annualRatePct, termMonths } = input;
  const paymentsMade = input.paymentsMade ?? 0;
  if (!Number.isFinite(principal) || principal <= 0 || principal > 1_000_000_000) throw new RangeError('Principal must be greater than 0 and no more than 1,000,000,000.');
  if (!Number.isFinite(annualRatePct) || annualRatePct < 0 || annualRatePct > 100) throw new RangeError('Annual interest rate must be between 0 and 100 percent.');
  if (!Number.isInteger(termMonths) || termMonths < 1 || termMonths > 600) throw new RangeError('Term must be an integer from 1 to 600 months.');
  if (!Number.isInteger(paymentsMade) || paymentsMade < 0 || paymentsMade > termMonths) throw new RangeError('Payments made must be an integer between 0 and the term.');
  const monthlyRate = annualRatePct / 1200;
  const payment = monthlyRate === 0
    ? principal / termMonths
    : principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -termMonths));
  const balance = monthlyRate === 0
    ? principal - payment * paymentsMade
    : principal * Math.pow(1 + monthlyRate, paymentsMade) - payment * ((Math.pow(1 + monthlyRate, paymentsMade) - 1) / monthlyRate);
  return {
    monthlyPayment: Number(payment.toFixed(2)),
    remainingBalance: Number(Math.max(0, balance).toFixed(2)),
    paymentsMade,
    paymentsRemaining: termMonths - paymentsMade,
    totalScheduledPayments: Number((payment * termMonths).toFixed(2)),
    totalScheduledInterest: Number((payment * termMonths - principal).toFixed(2)),
    assumptions: ['Fixed nominal annual rate divided into monthly periods.', 'End-of-month level payments.', 'No fees, taxes, insurance, arrears, irregular payments or prepayment penalties included.'],
    disclaimer: 'Illustrative arithmetic only. Confirm contract terms and obtain qualified legal, tax and lending review.'
  };
}


/** Source-defined FundFlow five-factor scorecard. Scores are owner-confirmed evidence ratings, not win probabilities. */
export type FundFlowFactor = 'missionFit' | 'relationshipAccess' | 'organizationalCapacity' | 'financialEfficiency' | 'strategicImportance';
export function evaluateFundFlowOpportunity(input: {
  category: 'aligned-foundation' | 'relationship-based-donor' | 'government-complex-rfp' | 'lottery-ticket';
  factors: Record<FundFlowFactor, number>;
  evidenceRefs: Record<FundFlowFactor, string>;
  humanConfirmed: boolean;
  hardKillFlags?: string[];
  archiveThreshold?: number;
  proceedThreshold?: number;
}) {
  const factorNames: FundFlowFactor[] = ['missionFit','relationshipAccess','organizationalCapacity','financialEfficiency','strategicImportance'];
  for (const key of factorNames) {
    const score = input.factors[key];
    if (!Number.isInteger(score) || score < 1 || score > 3) throw new RangeError(`${key} must be an integer from 1 to 3.`);
    if (!input.evidenceRefs[key]?.trim()) throw new Error(`An evidence reference is required for ${key}.`);
  }
  if (!input.humanConfirmed) throw new Error('An authorized user must confirm the five factor scores before the scorecard can be evaluated.');
  const archiveThreshold = input.archiveThreshold ?? 6;
  const proceedThreshold = input.proceedThreshold ?? 7;
  if (!Number.isInteger(archiveThreshold) || !Number.isInteger(proceedThreshold) || archiveThreshold < 5 || archiveThreshold > 14 || proceedThreshold < 6 || proceedThreshold > 15 || archiveThreshold >= proceedThreshold) {
    throw new RangeError('Thresholds must be integers within the 5–15 score range, with archiveThreshold lower than proceedThreshold.');
  }
  const total = factorNames.reduce((sum, key) => sum + input.factors[key], 0);
  const hardKillFlags = (input.hardKillFlags || []).map(flag => flag.trim()).filter(Boolean);
  const recommendation = hardKillFlags.length ? 'HOLD_FOR_HARD_KILL_REVIEW' : total <= archiveThreshold ? 'ARCHIVE_REVIEW' : total >= proceedThreshold ? 'PURSUE_REVIEW' : 'HOLD_FOR_REVIEW';
  return {
    total,
    minimum: 5,
    maximum: 15,
    category: input.category,
    factors: factorNames.map(key => ({ factor:key, score:input.factors[key], evidenceRef:input.evidenceRefs[key] })),
    hardKillFlags,
    archiveThreshold,
    proceedThreshold,
    recommendation,
    requiresHumanDecision: true,
    interpretation: 'Source-defined opportunity alignment heuristic only; not a prediction or probability of funding success. ARCHIVE/PURSUE are recommendations for authorized human confirmation, never automatic actions.'
  };
}

function toCents(value: number, label: string, allowZero = true): number {
  if (!Number.isFinite(value) || (allowZero ? value < 0 : value <= 0) || value > 1_000_000_000) throw new RangeError(`${label} must be ${allowZero ? 'non-negative' : 'greater than zero'} and no more than 1,000,000,000.`);
  return Math.round((value + Number.EPSILON) * 100);
}
function fromCents(value: number): number { return Number((value / 100).toFixed(2)); }

/** Capacity model from Self-Employed Edge: working hours less non-billable commitments, over working weeks. */
export function calculateBusinessCapacity(input: { workingHoursPerWeek:number; nonBillableHoursPerWeek:number; workingWeeksPerYear:number }) {
  const { workingHoursPerWeek, nonBillableHoursPerWeek, workingWeeksPerYear } = input;
  if (!Number.isFinite(workingHoursPerWeek) || workingHoursPerWeek <= 0 || workingHoursPerWeek > 168) throw new RangeError('Working hours per week must be greater than 0 and no more than 168.');
  if (!Number.isFinite(nonBillableHoursPerWeek) || nonBillableHoursPerWeek < 0 || nonBillableHoursPerWeek >= workingHoursPerWeek) throw new RangeError('Non-billable hours must be non-negative and less than working hours.');
  if (!Number.isFinite(workingWeeksPerYear) || workingWeeksPerYear <= 0 || workingWeeksPerYear > 52) throw new RangeError('Working weeks per year must be greater than 0 and no more than 52.');
  const billableHoursPerWeek = workingHoursPerWeek - nonBillableHoursPerWeek;
  return { billableHoursPerWeek:Number(billableHoursPerWeek.toFixed(2)), annualBillableHours:Number((billableHoursPerWeek * workingWeeksPerYear).toFixed(2)), formula:'(workingHoursPerWeek - nonBillableHoursPerWeek) * workingWeeksPerYear', assumptions:['Hours are user-entered estimates.','Working weeks already exclude leave and non-working weeks.','No utilization or demand guarantee is implied.'] };
}

/** Currency-safe floor-rate model from Self-Employed Edge. Money inputs are converted to integer cents before summing. */
export function calculateTrueRate(input: {
  annualOwnerCompensation:number; annualOperatingCosts:number; annualReserveTarget:number;
  workingHoursPerWeek:number; nonBillableHoursPerWeek:number; workingWeeksPerYear:number;
}) {
  const compensation = toCents(input.annualOwnerCompensation, 'Annual owner compensation');
  const operatingCosts = toCents(input.annualOperatingCosts, 'Annual operating costs');
  const reserve = toCents(input.annualReserveTarget, 'Annual reserve target');
  const capacity = calculateBusinessCapacity({ workingHoursPerWeek:input.workingHoursPerWeek, nonBillableHoursPerWeek:input.nonBillableHoursPerWeek, workingWeeksPerYear:input.workingWeeksPerYear });
  const requiredAnnualRevenueCents = compensation + operatingCosts + reserve;
  const floorRate = requiredAnnualRevenueCents / 100 / capacity.annualBillableHours;
  return {
    requiredAnnualRevenue:fromCents(requiredAnnualRevenueCents),
    components:{ annualOwnerCompensation:fromCents(compensation), annualOperatingCosts:fromCents(operatingCosts), annualReserveTarget:fromCents(reserve) },
    capacity,
    minimumHourlyRate:Number(floorRate.toFixed(4)),
    formula:'(annualOwnerCompensation + annualOperatingCosts + annualReserveTarget) / annualBillableHours',
    assumptions:['All money values are in the same currency and annual period.','Annual reserve target is an owner-entered target, not a tax calculation.','This is a sustainable floor-rate model, not a market-rate recommendation.','Taxes and owner benefits must be included in the appropriate user-entered amounts if required.']
  };
}

export function calculateOfferMargin(input: { price:number; directDeliveryCosts:number }) {
  const price = toCents(input.price, 'Offer price', false);
  const costs = toCents(input.directDeliveryCosts, 'Direct delivery costs');
  const profit = price - costs;
  return { price:fromCents(price), directDeliveryCosts:fromCents(costs), grossProfit:fromCents(profit), grossMarginPct:Number((profit / price * 100).toFixed(2)), markupPct:costs === 0 ? null : Number((profit / costs * 100).toFixed(2)), formula:'(price - directDeliveryCosts) / price * 100', note:'Excludes overhead, taxes, financing and other costs not included in directDeliveryCosts. Negative margin is allowed and shown.' };
}

export function forecastPipeline(input: { opportunities:Array<{ id:string; value:number; probabilityPct:number; probabilityBasis:'user-entered'|'historical'; evidenceRef?:string }> }) {
  if (!Array.isArray(input.opportunities) || input.opportunities.length > 500) throw new RangeError('Provide no more than 500 opportunities.');
  const ids = new Set<string>();
  let totalCents = 0;
  const rows = input.opportunities.map(item => {
    if (!item.id?.trim() || ids.has(item.id)) throw new Error('Each opportunity needs a unique non-empty ID.');
    ids.add(item.id);
    const valueCents = toCents(item.value, `Opportunity ${item.id} value`);
    if (!Number.isFinite(item.probabilityPct) || item.probabilityPct < 0 || item.probabilityPct > 100) throw new RangeError(`Opportunity ${item.id} probability must be between 0 and 100 percent.`);
    if (item.probabilityBasis === 'historical' && !item.evidenceRef?.trim()) throw new Error(`Opportunity ${item.id} needs an evidence reference for its historical probability.`);
    const expectedCents = Math.round(valueCents * item.probabilityPct / 100);
    totalCents += expectedCents;
    return { id:item.id, opportunityValue:fromCents(valueCents), probabilityPct:item.probabilityPct, probabilityBasis:item.probabilityBasis, evidenceRef:item.evidenceRef || null, weightedExpectedValue:fromCents(expectedCents) };
  });
  return { opportunityCount:rows.length, totalPipelineValue:fromCents(rows.reduce((sum,row)=>sum+toCents(row.opportunityValue,'Opportunity value'),0)), weightedExpectedValue:fromCents(totalCents), opportunities:rows, formula:'sum(opportunityValue * probabilityPct / 100)', note:'Probabilities must be user-entered or supported by the referenced historical data. This is a scenario estimate, not a certainty or guarantee.' };
}

export function forecastCash(input: { openingCash:number; entries:Array<{ id:string; date:string; direction:'inflow'|'outflow'; amount:number; sourceRef?:string }> }) {
  let balanceCents = toCents(input.openingCash, 'Opening cash');
  if (!Array.isArray(input.entries) || input.entries.length > 1000) throw new RangeError('Provide no more than 1,000 cash forecast entries.');
  const ids = new Set<string>();
  const entries = input.entries.map(entry => {
    if (!entry.id?.trim() || ids.has(entry.id)) throw new Error('Each cash forecast entry needs a unique non-empty ID.');
    ids.add(entry.id);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.date) || Number.isNaN(Date.parse(`${entry.date}T00:00:00Z`)) || new Date(`${entry.date}T00:00:00Z`).toISOString().slice(0,10) !== entry.date) throw new Error(`Entry ${entry.id} must have a valid YYYY-MM-DD date.`);
    const amountCents = toCents(entry.amount, `Entry ${entry.id} amount`);
    return { ...entry, amountCents };
  }).sort((a,b)=>a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const timeline = entries.map(entry => {
    balanceCents += entry.direction === 'inflow' ? entry.amountCents : -entry.amountCents;
    return { id:entry.id, date:entry.date, direction:entry.direction, amount:fromCents(entry.amountCents), sourceRef:entry.sourceRef || null, projectedBalance:fromCents(balanceCents) };
  });
  return { openingCash:fromCents(toCents(input.openingCash,'Opening cash')), closingCash:fromCents(balanceCents), lowestProjectedBalance:timeline.reduce((lowest,row)=>Math.min(lowest,row.projectedBalance),fromCents(toCents(input.openingCash,'Opening cash'))), timeline, formula:'openingCash + dated inflows - dated outflows', note:'Forecast includes only supplied entries; missing or uncertain cash events are not inferred.' };
}


export type AcquireFlowAdjustmentCategory = 'owner-compensation' | 'personal-expense' | 'discretionary-family' | 'one-time-expense' | 'non-cash-expense' | 'market-rent' | 'replacement-manager' | 'necessary-capex' | 'other';
export type AcquireFlowAdjustment = { id:string; label:string; direction:'addback'|'subtraction'; category:AcquireFlowAdjustmentCategory; amount:number; evidenceRef?:string; verified:boolean; alreadyIncluded?:boolean };

/**
 * Source-derived AcquireFlow SDE normalization. Only user-verified, evidence-linked adjustments
 * are included. Already-included items are excluded to prevent double counting.
 */
export function calculateAcquireFlowSde(input: {
  startingEarnings:number;
  startingBasis:'net-profit'|'stated-sde';
  currency?:string;
  adjustments:AcquireFlowAdjustment[];
}) {
  if (!Number.isFinite(input.startingEarnings) || Math.abs(input.startingEarnings) > 1_000_000_000) throw new RangeError('Starting earnings must be a finite amount within +/- 1,000,000,000.');
  if (!['net-profit','stated-sde'].includes(input.startingBasis)) throw new Error('Starting basis must be net-profit or stated-sde.');
  if (!Array.isArray(input.adjustments) || input.adjustments.length > 100) throw new RangeError('Provide no more than 100 SDE adjustments.');
  const startCents = Math.round(input.startingEarnings * 100);
  const ids = new Set<string>();
  let addbacksCents = 0;
  let subtractionsCents = 0;
  const included:Array<{id:string;label:string;direction:'addback'|'subtraction';category:AcquireFlowAdjustmentCategory;amount:number;evidenceRef:string}> = [];
  const excluded:Array<{id:string;label:string;direction:'addback'|'subtraction';amount:number;reason:string}> = [];
  for (const item of input.adjustments) {
    if (!item.id?.trim() || ids.has(item.id)) throw new Error('Each SDE adjustment needs a unique non-empty ID.');
    ids.add(item.id);
    if (!item.label?.trim()) throw new Error(`Adjustment ${item.id} needs a label.`);
    if (!['addback','subtraction'].includes(item.direction)) throw new Error(`Adjustment ${item.id} has an invalid direction.`);
    if (!['owner-compensation','personal-expense','discretionary-family','one-time-expense','non-cash-expense','market-rent','replacement-manager','necessary-capex','other'].includes(item.category)) throw new Error(`Adjustment ${item.id} has an invalid category.`);
    const amountCents = toCents(item.amount, `Adjustment ${item.id} amount`);
    let reason = '';
    if (item.alreadyIncluded) reason = 'Already included in starting earnings; excluded to prevent double counting.';
    else if (!item.verified) reason = 'Not marked as verified by the user; excluded pending review.';
    else if (!item.evidenceRef?.trim()) reason = 'Evidence reference is missing; excluded pending support.';
    if (reason) {
      excluded.push({ id:item.id, label:item.label, direction:item.direction, amount:fromCents(amountCents), reason });
      continue;
    }
    if (item.direction === 'addback') addbacksCents += amountCents;
    else subtractionsCents += amountCents;
    included.push({ id:item.id, label:item.label, direction:item.direction, category:item.category, amount:fromCents(amountCents), evidenceRef:item.evidenceRef!.trim() });
  }
  const normalizedCents = startCents + addbacksCents - subtractionsCents;
  const addbackPct = startCents > 0 ? Number((addbacksCents / startCents * 100).toFixed(2)) : null;
  const flags:string[] = [];
  if (normalizedCents < 0) flags.push('NORMALIZED_SDE_NEGATIVE');
  if (input.startingBasis === 'net-profit' && addbackPct !== null && addbackPct > 40) flags.push('ADDBACKS_EXCEED_40_PERCENT_OF_STATED_PROFIT');
  return {
    startingBasis:input.startingBasis,
    currency:input.currency?.trim() || null,
    startingEarnings:fromCents(startCents),
    totalVerifiedAddbacks:fromCents(addbacksCents),
    totalVerifiedSubtractions:fromCents(subtractionsCents),
    normalizedSde:fromCents(normalizedCents),
    addbacksPctOfStartingEarnings:addbackPct,
    includedAdjustments:included,
    excludedAdjustments:excluded,
    flags,
    formula:'startingEarnings + verified evidence-backed add-backs - verified evidence-backed subtractions',
    sourceRules:['Start with stated SDE or net profit.','Source-listed add-backs include owner compensation, owner personal expenses, discretionary/family expenses, one-time/non-recurring expenses and non-cash expenses.','Source-listed subtractions include fair-market rent, replacement manager salary and necessary annualized CapEx.','Do not count an adjustment already included in the starting earnings.'],
    requiresProfessionalReview:true,
    disclaimer:'Preliminary arithmetic from user-entered figures only. This is not an audit, valuation, Quality of Earnings opinion, accounting advice or investment recommendation. A qualified accountant must review adjustment eligibility and evidence.'
  };
}

export type AcquireFlowTriageFactor = 'sellerMotivation'|'financialPlausibility'|'ownerDependency'|'customerConcentration'|'industryTrend';
export type AcquireFlowSellerArchetype = 'weary-operator'|'retirement-planner'|'distressed-seller'|'opportunist'|'succession-less-founder'|'unknown';

/** Source-derived AcquireFlow triage. Thresholds are configurable heuristics; the result is never an automatic investment decision. */
export function evaluateAcquireFlowTriage(input: {
  askingPrice:number|null;
  statedSde:number|null;
  sellerArchetype:AcquireFlowSellerArchetype;
  sellerArchetypeEvidenceRef?:string;
  scores:Record<AcquireFlowTriageFactor,number>;
  scoreEvidenceRefs:Record<AcquireFlowTriageFactor,string>;
  hardKillFlags?:Array<{id:string;label:string;verified:boolean;evidenceRef?:string}>;
  multipleFlagThreshold?:number;
  killReviewAtOrBelow?:number;
  pursueAtOrAbove?:number;
}) {
  const factorNames:AcquireFlowTriageFactor[]=['sellerMotivation','financialPlausibility','ownerDependency','customerConcentration','industryTrend'];
  for (const key of factorNames) {
    const score=input.scores[key];
    if (!Number.isInteger(score) || score < 1 || score > 3) throw new RangeError(`${key} must be an integer from 1 to 3.`);
    if (!input.scoreEvidenceRefs[key]?.trim()) throw new Error(`An evidence reference is required for ${key}.`);
  }
  if (!['weary-operator','retirement-planner','distressed-seller','opportunist','succession-less-founder','unknown'].includes(input.sellerArchetype)) throw new Error('Seller archetype is invalid.');
  if (input.askingPrice !== null && (!Number.isFinite(input.askingPrice) || input.askingPrice <= 0)) throw new RangeError('Asking price must be positive or explicitly unknown (null).');
  if (input.statedSde !== null && !Number.isFinite(input.statedSde)) throw new RangeError('Stated SDE must be finite or explicitly unknown (null).');
  const multipleFlagThreshold=input.multipleFlagThreshold ?? 4.0;
  const killReviewAtOrBelow=input.killReviewAtOrBelow ?? 8;
  const pursueAtOrAbove=input.pursueAtOrAbove ?? 9;
  if (!Number.isFinite(multipleFlagThreshold) || multipleFlagThreshold <= 0 || multipleFlagThreshold > 20) throw new RangeError('Multiple flag threshold must be greater than 0 and no more than 20.');
  if (!Number.isInteger(killReviewAtOrBelow) || !Number.isInteger(pursueAtOrAbove) || killReviewAtOrBelow < 5 || killReviewAtOrBelow > 14 || pursueAtOrAbove < 6 || pursueAtOrAbove > 15 || killReviewAtOrBelow >= pursueAtOrAbove) throw new RangeError('Score thresholds must be integers from 5 to 15, with the kill-review threshold below the pursue threshold.');
  const hardKillFlags=(input.hardKillFlags || []).map(flag=>{
    if (!flag.id?.trim() || !flag.label?.trim()) throw new Error('Each hard-kill flag needs an ID and label.');
    return { id:flag.id, label:flag.label, verified:flag.verified===true, evidenceRef:flag.evidenceRef?.trim() || null, supported:flag.verified===true && !!flag.evidenceRef?.trim() };
  });
  const totalScore=factorNames.reduce((sum,key)=>sum+input.scores[key],0);
  const impliedSdeMultiple=input.askingPrice !== null && input.statedSde !== null && input.statedSde > 0 ? Number((input.askingPrice/input.statedSde).toFixed(3)) : null;
  const flags:string[]=[];
  if (impliedSdeMultiple !== null && impliedSdeMultiple > multipleFlagThreshold) flags.push('ASKING_MULTIPLE_ABOVE_CONFIGURED_ILLUSTRATIVE_THRESHOLD');
  if (hardKillFlags.some(flag=>flag.supported)) flags.push('EVIDENCE_SUPPORTED_HARD_KILL_FLAG');
  if (hardKillFlags.some(flag=>!flag.supported)) flags.push('UNVERIFIED_HARD_KILL_FLAG_REQUIRES_REVIEW');
  if (input.sellerArchetype === 'opportunist' && input.sellerArchetypeEvidenceRef?.trim()) flags.push('SELLER_CLASSIFIED_AS_OPPORTUNIST');
  const acceptedArchetypes=['weary-operator','retirement-planner','distressed-seller','succession-less-founder'];
  let recommendation:'KILL_REVIEW'|'PURSUE_REVIEW'|'HOLD_FOR_EVIDENCE'|'HOLD_FOR_REVIEW';
  if (hardKillFlags.some(flag=>flag.supported) || (input.sellerArchetype==='opportunist' && !!input.sellerArchetypeEvidenceRef?.trim()) || totalScore <= killReviewAtOrBelow) recommendation='KILL_REVIEW';
  else if (hardKillFlags.some(flag=>!flag.supported) || input.sellerArchetype==='unknown' || !input.sellerArchetypeEvidenceRef?.trim()) recommendation='HOLD_FOR_EVIDENCE';
  else if (totalScore >= pursueAtOrAbove && acceptedArchetypes.includes(input.sellerArchetype)) recommendation='PURSUE_REVIEW';
  else recommendation='HOLD_FOR_REVIEW';
  return {
    totalScore, minimumScore:5, maximumScore:15,
    factors:factorNames.map(key=>({factor:key,score:input.scores[key],evidenceRef:input.scoreEvidenceRefs[key]})),
    sellerArchetype:input.sellerArchetype,
    sellerArchetypeEvidenceRef:input.sellerArchetypeEvidenceRef?.trim() || null,
    askingPrice:input.askingPrice,
    statedSde:input.statedSde,
    impliedSdeMultiple,
    multipleFlagThreshold,
    scoreThresholds:{killReviewAtOrBelow,pursueAtOrAbove},
    hardKillFlags,
    flags,
    recommendation,
    requiresHumanDecision:true,
    thresholdNote:'The 4.0x multiple is an illustrative source example, not a universal valuation rule. Score thresholds are source-derived heuristics and remain configurable.',
    disclaimer:'Workflow triage only. This is not a valuation, financing decision, investment recommendation or automatic decision to acquire or reject a business. Verify source data and obtain qualified accounting, legal, tax and transaction review.'
  };
}


export type NicheOpportunityFactor = 'problemUrgency' | 'willingnessToPay' | 'reachability' | 'differentiation' | 'deliveryFeasibility' | 'evidenceQuality';
export function evaluateNicheOpportunity(input: {
  factors: Record<NicheOpportunityFactor, number>;
  evidenceRefs: Record<NicheOpportunityFactor, string>;
  ownerConfirmed: boolean;
  holdAtOrBelow?: number;
  pilotAtOrAbove?: number;
}) {
  const keys:NicheOpportunityFactor[]=['problemUrgency','willingnessToPay','reachability','differentiation','deliveryFeasibility','evidenceQuality'];
  for (const key of keys) {
    if (!Number.isInteger(input.factors[key]) || input.factors[key] < 1 || input.factors[key] > 5) throw new RangeError(key+' must be an integer from 1 to 5.');
    if (!input.evidenceRefs[key]?.trim()) throw new Error('An evidence reference is required for '+key+'.');
  }
  if (!input.ownerConfirmed) throw new Error('The owner must confirm the evidence-based factor ratings.');
  const holdAtOrBelow=input.holdAtOrBelow ?? 14;
  const pilotAtOrAbove=input.pilotAtOrAbove ?? 22;
  if (!Number.isInteger(holdAtOrBelow) || !Number.isInteger(pilotAtOrAbove) || holdAtOrBelow < 6 || pilotAtOrAbove > 30 || holdAtOrBelow >= pilotAtOrAbove) throw new RangeError('Thresholds must be integers from 6 to 30, with holdAtOrBelow below pilotAtOrAbove.');
  const total=keys.reduce((sum,key)=>sum+input.factors[key],0);
  return {
    total, minimum:6, maximum:30,
    factors:keys.map(factor=>({factor,score:input.factors[factor],evidenceRef:input.evidenceRefs[factor]})),
    holdAtOrBelow,pilotAtOrAbove,
    status:total<=holdAtOrBelow?'HOLD_FOR_MORE_EVIDENCE':total>=pilotAtOrAbove?'DESIGN_SMALL_VALIDATION_PILOT':'RESEARCH_MORE',
    requiresHumanDecision:true,
    interpretation:'Owner-confirmed hypothesis score only. It is not proof of demand, market size, revenue or product-market fit. Validate with real customer evidence before investing.'
  };
}

export function calculateMarketingCampaignMetrics(input: {
  spend:number; impressions:number; clicks:number; leads:number; customers:number; attributedRevenue:number;
}) {
  const money=(value:number,label:string)=>toCents(value,label);
  const spendCents=money(input.spend,'Campaign spend');
  const revenueCents=money(input.attributedRevenue,'Attributed revenue');
  const counts=[input.impressions,input.clicks,input.leads,input.customers];
  if (counts.some(value=>!Number.isInteger(value)||value<0||value>1_000_000_000)) throw new RangeError('Impressions, clicks, leads and customers must be non-negative integer counts.');
  const flags:string[]=[];
  if (input.clicks>input.impressions) flags.push('CLICKS_EXCEED_IMPRESSIONS_CHECK_TRACKING');
  if (input.leads>input.clicks) flags.push('LEADS_EXCEED_CLICKS_CHECK_ATTRIBUTION');
  if (input.customers>input.leads) flags.push('CUSTOMERS_EXCEED_LEADS_CHECK_ATTRIBUTION');
  const ratio=(numerator:number,denominator:number,scale=1)=>denominator===0?null:Number((numerator/denominator*scale).toFixed(4));
  const spend=fromCents(spendCents), revenue=fromCents(revenueCents);
  return {
    spend,revenue,impressions:input.impressions,clicks:input.clicks,leads:input.leads,customers:input.customers,
    clickThroughRatePct:ratio(input.clicks,input.impressions,100),
    costPerClick:input.clicks?Number((spend/input.clicks).toFixed(2)):null,
    leadConversionRatePct:ratio(input.leads,input.clicks,100),
    customerConversionRatePct:ratio(input.customers,input.leads,100),
    customerAcquisitionCost:input.customers?Number((spend/input.customers).toFixed(2)):null,
    returnOnAdSpend:spendCents?Number((revenue/spend).toFixed(4)):null,
    revenueLessAdSpend:fromCents(revenueCents-spendCents),
    flags,
    assumptions:['Attributed revenue is user-supplied and is not independently verified.','Metrics are descriptive ratios, not proof of causal campaign impact.','No platform fees, refunds, taxes, payroll or fulfillment costs are included unless already reflected in the supplied figures.']
  };
}

export type PromptPackQualityCheck = 'uniquePromptIds'|'sourceProvenance'|'licenseRecorded'|'inputOutputContracts'|'prerequisitesDefined'|'safetyBoundaries'|'examplesIncluded'|'acceptanceTests'|'versioning'|'ownerReview';
export function auditPromptPackQuality(input: { checks:Record<PromptPackQualityCheck,boolean>; evidenceRefs:Partial<Record<PromptPackQualityCheck,string>> }) {
  const keys:PromptPackQualityCheck[]=['uniquePromptIds','sourceProvenance','licenseRecorded','inputOutputContracts','prerequisitesDefined','safetyBoundaries','examplesIncluded','acceptanceTests','versioning','ownerReview'];
  const critical:PromptPackQualityCheck[]=['sourceProvenance','licenseRecorded','safetyBoundaries','acceptanceTests'];
  const missing=keys.filter(key=>input.checks[key]!==true);
  const missingEvidence=keys.filter(key=>input.checks[key]===true&&!input.evidenceRefs[key]?.trim());
  const blockers=[...critical.filter(key=>input.checks[key]!==true).map(key=>'CRITICAL_CHECK_MISSING:'+key),...missingEvidence.map(key=>'EVIDENCE_REFERENCE_MISSING:'+key)];
  const passed=keys.length-missing.length;
  const score=Math.round(passed/keys.length*100);
  return {
    score,passed,total:keys.length,missingChecks:missing,missingEvidence,blockers,
    status:blockers.length===0&&score>=80?'READY_FOR_OWNER_STAGING':'NEEDS_WORK',
    canActivate:false,
    note:'This is a packaging-quality gate, not a trust or safety certification. Owner review and the separate capability activation process are still required.'
  };
}
