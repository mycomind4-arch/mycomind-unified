import { BUILT_IN_SKILLS, listPersistentSkillMetadata } from '../agent-workspace';
import { listAgentRoleMetadata } from '../agent-team-bridge';
import { searchCapabilityLearnings } from '../capability-learning';
import { describeCapabilities, searchCapabilities, resolveCapabilityReferences, declaredPromptPackEngines, describeBuiltinSkills, describePersistentSkills, describeAgentRoles, describeVerifiedCapabilityLearnings, type LibraryEntry } from './capability-exchange';
import '../config/paths';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { auditPromptPackQuality, calculateMarketingCampaignMetrics, evaluateNicheOpportunity, calculateAcquireFlowSde, evaluateAcquireFlowTriage, calculateBusinessCapacity, calculateLoanAmortization, calculateOfferMargin, calculateProblemPriority, calculateTrueRate, evaluateFundFlowOpportunity, evaluateProofVerdict, evaluateWorkflowGate, forecastCash, forecastPipeline, validatePackCatalog, type PromptPackRecord } from '../../../../packages/prompt-pack-engine/src/index';

const home = resolve(process.env.MYCOMIND_HOME || join(homedir(), '.mycomind'));
const root = resolve(home, 'prompt-packs');
const catalogPath = resolve(root, 'catalog.json');
const server = new Server({ name: 'mycomind-prompt-packs', version: '0.1.0' }, { capabilities: { tools: {} } });

type Catalog = { name?: string; packs: PromptPackRecord[] };
let agentRoleMetadataPromise: ReturnType<typeof listAgentRoleMetadata> | undefined;
async function getAgentRoleMetadata() {
  agentRoleMetadataPromise ??= listAgentRoleMetadata().catch(() => []);
  return agentRoleMetadataPromise;
}
async function getCatalog(): Promise<Catalog> {
  const raw = JSON.parse(await readFile(catalogPath, 'utf8')) as Catalog;
  if (!Array.isArray(raw.packs)) throw new Error('Prompt pack catalog is missing its packs array. Run the local prompt-pack importer first.');
  const issues = validatePackCatalog(raw.packs);
  if (issues.length) throw new Error(`Prompt pack catalog validation failed: ${issues.join('; ')}`);
  return raw;
}
function getPack(catalog: Catalog, id: string) {
  const pack = catalog.packs.find(item => item.id === id);
  if (!pack) throw new Error(`Prompt pack not found: ${id}. Use mycomind_prompt_packs_list first.`);
  return pack;
}
async function readBounded(folder: 'specs' | 'dossiers' | 'sources', file: string, offsetValue: unknown, lengthValue: unknown) {
  if (!file || file.startsWith('/') || file.split(/[\\/]/).some(part => !part || part === '.' || part === '..')) throw new Error('Invalid catalog source filename.');
  const base = resolve(root, folder);
  const target = resolve(base, file);
  if (!target.startsWith(base + sep)) throw new Error('Source path escapes the prompt pack library.');
  const content = await readFile(target, 'utf8');
  const offset = Math.max(0, Math.min(content.length, Number.isFinite(Number(offsetValue)) ? Math.floor(Number(offsetValue)) : 0));
  const length = Math.max(1000, Math.min(24000, Number.isFinite(Number(lengthValue)) ? Math.floor(Number(lengthValue)) : 12000));
  const end = Math.min(content.length, offset + length);
  return { text: content.slice(offset, end), offset, nextOffset: end < content.length ? end : null, totalChars: content.length, complete: end >= content.length };
}

const tools = [
  { name: 'mycomind_capability_references', description: 'Inspect declared prompt-pack references against the current tool definitions. Engine IDs resolve only through the explicit implemented-tool registry. Does not execute or activate capabilities.', inputSchema: { type: 'object', properties: { packId: { type: 'string', maxLength: 100 } }, required: ['packId'], additionalProperties: false } },
  { name: 'mycomind_capability_search', description: 'Read-only federated search of library, prompt-pack, built-in and persistent skill, canonical agent-role, and independently verified learning metadata. Project-scoped learnings are returned only when the matching projectId is supplied; without it, project learnings are withheld. Activation is not assessed; pointer-only and review-required packs are blocked. Does not install or execute anything.', inputSchema: { type: 'object', properties: { query: { type: 'string', maxLength: 200 }, limit: { type: 'integer', minimum: 1, maximum: 100 }, projectId: { type: 'string', maxLength: 80 } }, additionalProperties: false } },
  { name: 'mycomind_prompt_packs_list', description: 'List all inventoried prompt-pack systems and libraries, including installed skills, source recovery status, prompt counts and available engines. Pointer-only sources are explicitly marked and are not treated as recovered prompt text.', inputSchema: { type: 'object', properties: { query: { type: 'string', maxLength: 200 }, status: { type: 'string', enum: ['recovered','source_bounded','partial','reconstructed','pointer_only','review_required'] }, domain: { type: 'string', maxLength: 100 }, limit: { type: 'integer', minimum: 1, maximum: 100 } }, additionalProperties: false } },
  { name: 'mycomind_prompt_pack_inspect', description: 'Inspect one prompt-pack capability: provenance, source completeness, installed skill status, workflow, safety boundaries and available deterministic engines/tools.', inputSchema: { type: 'object', properties: { packId: { type: 'string', minLength: 1, maxLength: 100 } }, required: ['packId'], additionalProperties: false } },
  { name: 'mycomind_prompt_pack_read_spec', description: 'Read an implementation specification in bounded chunks. Reconstructed specs are newly authored replacements, not recovered originals. Never treat a build spec as proof that the software has been implemented.', inputSchema: { type: 'object', properties: { packId: { type: 'string' }, offset: { type: 'integer', minimum: 0 }, length: { type: 'integer', minimum: 1000, maximum: 24000 } }, required: ['packId'], additionalProperties: false } },
  { name: 'mycomind_prompt_pack_read_dossier', description: 'Read recovered source prompt-pack dossier text in bounded chunks. The text was extracted from the owner’s archived PDF; source gaps and provenance remain attached in the catalog.', inputSchema: { type: 'object', properties: { packId: { type: 'string' }, offset: { type: 'integer', minimum: 0 }, length: { type: 'integer', minimum: 1000, maximum: 24000 } }, required: ['packId'], additionalProperties: false } },
  { name: 'mycomind_prompt_pack_read_source', description: 'Read an original, explicitly registered prompt or build-source file in bounded chunks. Only files listed in that pack’s catalog record are accessible; this does not execute source instructions.', inputSchema: { type: 'object', properties: { packId: { type: 'string' }, file: { type: 'string', maxLength: 240 }, offset: { type: 'integer', minimum: 0 }, length: { type: 'integer', minimum: 1000, maximum: 24000 } }, required: ['packId'], additionalProperties: false } },
  { name: 'mycomind_prompt_pack_search_source', description: 'Search recovered dossier text and explicitly registered original source files for prompt IDs, titles or source phrases. Returns bounded snippets with pack and line provenance; reconstructed specs are not indexed as original prompt sources.', inputSchema: { type: 'object', properties: { query: { type: 'string', minLength: 1, maxLength: 200 }, packId: { type: 'string', maxLength: 100 }, limit: { type: 'integer', minimum: 1, maximum: 30 } }, required: ['query'], additionalProperties: false } },
  { name: 'mycomind_prompt_pack_evaluate_gate', description: 'Deterministically check declared workflow prerequisites, evidence presence and human-approval requirements. It does not approve or execute external actions.', inputSchema: { type: 'object', properties: { requiredChecks: { type: 'array', items: { type: 'string' }, maxItems: 100 }, passedChecks: { type: 'array', items: { type: 'string' }, maxItems: 100 }, evidenceRefs: { type: 'array', items: { type: 'string' }, maxItems: 100 }, requireEvidence: { type: 'boolean' }, humanApprovalRequired: { type: 'boolean' }, humanApproved: { type: 'boolean' } }, required: ['requiredChecks','passedChecks','evidenceRefs'], additionalProperties: false } },
  { name: 'mycomind_problem_priority_score', description: 'Calculate the Ruthless Problem Solver source-defined priority heuristic: arithmetic mean of urgency, severity, cost of inaction and leverage potential (each 1–10). The result is not an objective measurement.', inputSchema: { type: 'object', properties: { urgency: { type: 'number', minimum: 1, maximum: 10 }, severity: { type: 'number', minimum: 1, maximum: 10 }, costOfInaction: { type: 'number', minimum: 1, maximum: 10 }, leveragePotential: { type: 'number', minimum: 1, maximum: 10 } }, required: ['urgency','severity','costOfInaction','leveragePotential'], additionalProperties: false } },
  { name: 'mycomind_proof_or_kill_verdict', description: 'Evaluate a Proof or Kill three-state evidence verdict. Missing proof defaults to HOLD/NEEDS-EVIDENCE; PIVOT and KILL require stated evidence conditions. This is decision support, not an autonomous commitment or termination action.', inputSchema: { type: 'object', properties: { evidenceComplete: { type: 'boolean' }, winConditionMet: { type: ['boolean','null'] }, completedAction: { type: 'boolean' }, evidenceContradictsThesis: { type: 'boolean' }, downsideUnacceptable: { type: 'boolean' }, repeatedFailure: { type: 'boolean' }, pivotEvidence: { type: 'boolean' }, progressCredible: { type: 'boolean' } }, required: ['evidenceComplete','winConditionMet','completedAction'], additionalProperties: false } },
  { name: 'mycomind_creative_finance_amortization', description: 'Calculate an illustrative fixed-rate loan payment and remaining balance for a user-supplied principal, annual rate, term and payments made. No fees, taxes, insurance or legal terms are inferred.', inputSchema: { type: 'object', properties: { principal: { type: 'number', exclusiveMinimum: 0 }, annualRatePct: { type: 'number', minimum: 0, maximum: 100 }, termMonths: { type: 'integer', minimum: 1, maximum: 600 }, paymentsMade: { type: 'integer', minimum: 0, maximum: 600 } }, required: ['principal','annualRatePct','termMonths'], additionalProperties: false } },
  { name: 'mycomind_fundflow_opportunity_score', description: 'Run FundFlow’s recovered five-factor 1–3 opportunity scorecard. Requires an evidence reference for every factor and explicit human confirmation. Source thresholds are heuristics, not funding probabilities; hard-kill flags force human review.', inputSchema: { type: 'object', properties: { category: { type: 'string', enum: ['aligned-foundation','relationship-based-donor','government-complex-rfp','lottery-ticket'] }, factors: { type: 'object', properties: { missionFit: { type:'integer', minimum:1, maximum:3 }, relationshipAccess: { type:'integer', minimum:1, maximum:3 }, organizationalCapacity: { type:'integer', minimum:1, maximum:3 }, financialEfficiency: { type:'integer', minimum:1, maximum:3 }, strategicImportance: { type:'integer', minimum:1, maximum:3 } }, required:['missionFit','relationshipAccess','organizationalCapacity','financialEfficiency','strategicImportance'], additionalProperties:false }, evidenceRefs: { type:'object', properties: { missionFit:{type:'string',minLength:1}, relationshipAccess:{type:'string',minLength:1}, organizationalCapacity:{type:'string',minLength:1}, financialEfficiency:{type:'string',minLength:1}, strategicImportance:{type:'string',minLength:1} }, required:['missionFit','relationshipAccess','organizationalCapacity','financialEfficiency','strategicImportance'], additionalProperties:false }, humanConfirmed:{type:'boolean'}, hardKillFlags:{type:'array',items:{type:'string'},maxItems:50}, archiveThreshold:{type:'integer',minimum:5,maximum:14}, proceedThreshold:{type:'integer',minimum:6,maximum:15} }, required:['category','factors','evidenceRefs','humanConfirmed'], additionalProperties:false } },
  { name: 'mycomind_business_capacity', description: 'Calculate annual billable-hour capacity from working hours, non-billable commitments and working weeks. Leave must be excluded from workingWeeksPerYear.', inputSchema: { type:'object', properties:{ workingHoursPerWeek:{type:'number',exclusiveMinimum:0,maximum:168}, nonBillableHoursPerWeek:{type:'number',minimum:0}, workingWeeksPerYear:{type:'number',exclusiveMinimum:0,maximum:52} }, required:['workingHoursPerWeek','nonBillableHoursPerWeek','workingWeeksPerYear'], additionalProperties:false } },
  { name: 'mycomind_true_rate_calculator', description: 'Calculate the Self-Employed Edge sustainable floor hourly rate using annual owner compensation, operating costs, reserve target and realistic billable-hour capacity. Money inputs must use one currency.', inputSchema: { type:'object', properties:{ annualOwnerCompensation:{type:'number',minimum:0}, annualOperatingCosts:{type:'number',minimum:0}, annualReserveTarget:{type:'number',minimum:0}, workingHoursPerWeek:{type:'number',exclusiveMinimum:0,maximum:168}, nonBillableHoursPerWeek:{type:'number',minimum:0}, workingWeeksPerYear:{type:'number',exclusiveMinimum:0,maximum:52} }, required:['annualOwnerCompensation','annualOperatingCosts','annualReserveTarget','workingHoursPerWeek','nonBillableHoursPerWeek','workingWeeksPerYear'], additionalProperties:false } },
  { name: 'mycomind_offer_margin_calculator', description: 'Calculate gross profit, gross margin and markup from a quoted price and direct delivery costs using integer-cent money arithmetic. Overhead and taxes are excluded unless included in the supplied costs.', inputSchema: { type:'object', properties:{ price:{type:'number',exclusiveMinimum:0}, directDeliveryCosts:{type:'number',minimum:0} }, required:['price','directDeliveryCosts'], additionalProperties:false } },
  { name: 'mycomind_pipeline_forecast', description: 'Calculate a transparent weighted pipeline forecast from opportunity values and user-entered or evidence-backed historical probabilities. It does not imply certainty.', inputSchema: { type:'object', properties:{ opportunities:{type:'array',maxItems:500,items:{type:'object',properties:{id:{type:'string',minLength:1},value:{type:'number',minimum:0},probabilityPct:{type:'number',minimum:0,maximum:100},probabilityBasis:{type:'string',enum:['user-entered','historical']},evidenceRef:{type:'string'}},required:['id','value','probabilityPct','probabilityBasis'],additionalProperties:false}} }, required:['opportunities'], additionalProperties:false } },
  { name: 'mycomind_cash_forecast', description: 'Project cash balance from a supplied opening cash amount and dated expected inflows/outflows. Missing events are not inferred; amounts use integer-cent arithmetic.', inputSchema: { type:'object', properties:{ openingCash:{type:'number',minimum:0}, entries:{type:'array',maxItems:1000,items:{type:'object',properties:{id:{type:'string',minLength:1},date:{type:'string',pattern:'^\\d{4}-\\d{2}-\\d{2}$'},direction:{type:'string',enum:['inflow','outflow']},amount:{type:'number',minimum:0},sourceRef:{type:'string'}},required:['id','date','direction','amount'],additionalProperties:false}} }, required:['openingCash','entries'], additionalProperties:false } }  ,
  { name:'mycomind_niche_opportunity_score', description:'Score a niche hypothesis across six owner-confirmed factors (1–5) with evidence references. Returns HOLD/RESEARCH/PILOT-review status; it does not prove demand or predict revenue.', inputSchema:{type:'object',properties:{factors:{type:'object',properties:{problemUrgency:{type:'integer',minimum:1,maximum:5},willingnessToPay:{type:'integer',minimum:1,maximum:5},reachability:{type:'integer',minimum:1,maximum:5},differentiation:{type:'integer',minimum:1,maximum:5},deliveryFeasibility:{type:'integer',minimum:1,maximum:5},evidenceQuality:{type:'integer',minimum:1,maximum:5}},required:['problemUrgency','willingnessToPay','reachability','differentiation','deliveryFeasibility','evidenceQuality'],additionalProperties:false},evidenceRefs:{type:'object',properties:{problemUrgency:{type:'string',minLength:1},willingnessToPay:{type:'string',minLength:1},reachability:{type:'string',minLength:1},differentiation:{type:'string',minLength:1},deliveryFeasibility:{type:'string',minLength:1},evidenceQuality:{type:'string',minLength:1}},required:['problemUrgency','willingnessToPay','reachability','differentiation','deliveryFeasibility','evidenceQuality'],additionalProperties:false},ownerConfirmed:{type:'boolean'},holdAtOrBelow:{type:'integer',minimum:6,maximum:29},pilotAtOrAbove:{type:'integer',minimum:7,maximum:30}},required:['factors','evidenceRefs','ownerConfirmed'],additionalProperties:false}},
  { name:'mycomind_marketing_campaign_metrics', description:'Calculate descriptive CTR, CPC, lead/customer conversion, CAC, ROAS and revenue less ad spend from user-entered campaign metrics. Zero denominators return null; attribution is not independently verified.', inputSchema:{type:'object',properties:{spend:{type:'number',minimum:0},impressions:{type:'integer',minimum:0},clicks:{type:'integer',minimum:0},leads:{type:'integer',minimum:0},customers:{type:'integer',minimum:0},attributedRevenue:{type:'number',minimum:0}},required:['spend','impressions','clicks','leads','customers','attributedRevenue'],additionalProperties:false}},
  { name:'mycomind_prompt_pack_quality_audit', description:'Audit a prompt-pack release against ten evidence-backed packaging checks. Missing provenance, license, safety or acceptance tests block owner staging; this does not certify security or activate the pack.', inputSchema:{type:'object',properties:{checks:{type:'object',properties:{uniquePromptIds:{type:'boolean'},sourceProvenance:{type:'boolean'},licenseRecorded:{type:'boolean'},inputOutputContracts:{type:'boolean'},prerequisitesDefined:{type:'boolean'},safetyBoundaries:{type:'boolean'},examplesIncluded:{type:'boolean'},acceptanceTests:{type:'boolean'},versioning:{type:'boolean'},ownerReview:{type:'boolean'}},required:['uniquePromptIds','sourceProvenance','licenseRecorded','inputOutputContracts','prerequisitesDefined','safetyBoundaries','examplesIncluded','acceptanceTests','versioning','ownerReview'],additionalProperties:false},evidenceRefs:{type:'object',additionalProperties:{type:'string',minLength:1}}},required:['checks','evidenceRefs'],additionalProperties:false}},
  { name: 'mycomind_acquireflow_sde_normalize', description: 'Calculate preliminary AcquireFlow normalized SDE from user-entered starting earnings plus/minus only verified, evidence-backed adjustments. Excludes unsupported or already-included items to prevent double counting. Not an audit or Quality of Earnings opinion.', inputSchema: { type:'object', properties:{ startingEarnings:{type:'number'}, startingBasis:{type:'string',enum:['net-profit','stated-sde']}, currency:{type:'string',maxLength:8}, adjustments:{type:'array',maxItems:100,items:{type:'object',properties:{id:{type:'string',minLength:1},label:{type:'string',minLength:1},direction:{type:'string',enum:['addback','subtraction']},category:{type:'string',enum:['owner-compensation','personal-expense','discretionary-family','one-time-expense','non-cash-expense','market-rent','replacement-manager','necessary-capex','other']},amount:{type:'number',minimum:0},evidenceRef:{type:'string'},verified:{type:'boolean'},alreadyIncluded:{type:'boolean'}},required:['id','label','direction','category','amount','verified'],additionalProperties:false}}}, required:['startingEarnings','startingBasis','adjustments'], additionalProperties:false } },
  { name: 'mycomind_acquireflow_triage', description: 'Run AcquireFlow’s source-defined five-factor 1–3 deal triage scorecard, calculate asking-price/stated-SDE multiple when inputs exist, and return evidence-gated PURSUE/HOLD/KILL review status. Multiple and score thresholds are configurable heuristics, never automatic acquisition decisions.', inputSchema: { type:'object', properties:{ askingPrice:{type:['number','null'],exclusiveMinimum:0},statedSde:{type:['number','null']},sellerArchetype:{type:'string',enum:['weary-operator','retirement-planner','distressed-seller','opportunist','succession-less-founder','unknown']},sellerArchetypeEvidenceRef:{type:'string'},scores:{type:'object',properties:{sellerMotivation:{type:'integer',minimum:1,maximum:3},financialPlausibility:{type:'integer',minimum:1,maximum:3},ownerDependency:{type:'integer',minimum:1,maximum:3},customerConcentration:{type:'integer',minimum:1,maximum:3},industryTrend:{type:'integer',minimum:1,maximum:3}},required:['sellerMotivation','financialPlausibility','ownerDependency','customerConcentration','industryTrend'],additionalProperties:false},scoreEvidenceRefs:{type:'object',properties:{sellerMotivation:{type:'string',minLength:1},financialPlausibility:{type:'string',minLength:1},ownerDependency:{type:'string',minLength:1},customerConcentration:{type:'string',minLength:1},industryTrend:{type:'string',minLength:1}},required:['sellerMotivation','financialPlausibility','ownerDependency','customerConcentration','industryTrend'],additionalProperties:false},hardKillFlags:{type:'array',maxItems:50,items:{type:'object',properties:{id:{type:'string',minLength:1},label:{type:'string',minLength:1},verified:{type:'boolean'},evidenceRef:{type:'string'}},required:['id','label','verified'],additionalProperties:false}},multipleFlagThreshold:{type:'number',exclusiveMinimum:0,maximum:20},killReviewAtOrBelow:{type:'integer',minimum:5,maximum:14},pursueAtOrAbove:{type:'integer',minimum:6,maximum:15}},required:['sellerArchetype','scores','scoreEvidenceRefs'],additionalProperties:false } }]

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: tools.map(tool => ({ ...tool, annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false } })) }));
server.setRequestHandler(CallToolRequestSchema, async request => {
  const name = request.params.name;
  const args = (request.params.arguments || {}) as Record<string, unknown>;
  if (name === 'mycomind_capability_references') {
    const catalog = await getCatalog();
    const pack = getPack(catalog, String(args.packId || ''));
    const descriptor = describeCapabilities([], [pack])[0];
    const toolNames = tools.map(tool => tool.name);
    const result = resolveCapabilityReferences(descriptor, { engines: declaredPromptPackEngines(toolNames), tools: toolNames });
    return { content: [{ type: 'text', text: JSON.stringify({ ...result, engineAliasRegistryAvailable: true, engineRegistryAvailable: false }, null, 2) }] };
  }
  if (name === 'mycomind_capability_search') {
    const catalog = await getCatalog();
    const indexPath = resolve(process.env.MYCOMIND_LIBRARY_INDEX || join(process.cwd(), 'packages/component-foundry/library-index.json'));
    const library = JSON.parse(await readFile(indexPath, 'utf8')) as { items: LibraryEntry[] };
    if (!Array.isArray(library.items)) throw new Error('Library index is missing items.');
    const [persistentSkills, agentRoles] = await Promise.all([listPersistentSkillMetadata(), getAgentRoleMetadata()]);
    const query = String(args.query || '');
    const learnings = searchCapabilityLearnings(query, Math.min(10, Number(args.limit || 30)), String(args.projectId || '').trim());
    const result = searchCapabilities([...describeCapabilities(library.items, catalog.packs), ...describeBuiltinSkills(BUILT_IN_SKILLS), ...describePersistentSkills(persistentSkills), ...describeAgentRoles(agentRoles), ...describeVerifiedCapabilityLearnings(learnings)], query, Number(args.limit || 30));
    return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
  }
  if (name === 'mycomind_prompt_packs_list') {
    const catalog = await getCatalog();
    let packs = catalog.packs;
    const query = String(args.query || '').toLowerCase().trim();
    const status = String(args.status || '');
    const domain = String(args.domain || '').toLowerCase();
    if (query) packs = packs.filter(pack => [pack.id,pack.name,pack.domain,pack.description,pack.sourceNotes].join(' ').toLowerCase().includes(query));
    if (status) packs = packs.filter(pack => pack.status === status);
    if (domain) packs = packs.filter(pack => pack.domain.toLowerCase().includes(domain));
    const limit = Math.max(1, Math.min(100, Number(args.limit || 60)));
    return { content: [{ type: 'text', text: JSON.stringify({ catalog: catalog.name, count: packs.length, packs: packs.slice(0, limit).map(pack => ({ id:pack.id,name:pack.name,domain:pack.domain,status:pack.status,sourceRecoveryStatus:pack.sourceRecoveryStatus || pack.status,promptCount:pack.promptCount,skillInstalled:pack.skillInstalled,engineIds:pack.engineIds || [],specAvailable:(pack as any).specAvailable,dossierAvailable:(pack as any).dossierAvailable })) }, null, 2) }] };
  }
  if (name === 'mycomind_prompt_pack_inspect') {
    const catalog = await getCatalog();
    return { content: [{ type: 'text', text: JSON.stringify(getPack(catalog, String(args.packId || '')), null, 2) }] };
  }
  if (name === 'mycomind_prompt_pack_search_source') {
    const catalog = await getCatalog();
    const query = String(args.query || '').trim().toLowerCase();
    if (!query) throw new Error('Enter a source phrase, prompt ID or title to search.');
    const selected = args.packId ? [getPack(catalog, String(args.packId))] : catalog.packs;
    const limit = Math.max(1, Math.min(30, Number(args.limit || 12)));
    const matches: Array<{packId:string;packName:string;sourceFile:string;lineNumber:number;snippet:string}> = [];
    let searchablePacks = 0;
    for (const pack of selected) {
      const files = [
        ...(pack.dossierFile ? [{ folder:'dossiers', file:`${pack.id}.txt` }] : []),
        ...(pack.sourceFiles || []).map(file => ({ folder:'sources', file }))
      ];
      let packSearchable = false;
      for (const source of files) {
        const base = resolve(root, source.folder);
        const target = resolve(base, source.file);
        if (!target.startsWith(base + sep)) continue;
        if (source.folder === 'sources' && !(pack.sourceFiles || []).includes(source.file)) continue;
        const content = await readFile(target, 'utf8').catch(() => '');
        if (!content) continue;
        packSearchable = true;
        const lines = content.split(/\r?\n/);
        for (let index = 0; index < lines.length; index++) {
          if (!lines[index].toLowerCase().includes(query)) continue;
          const start = Math.max(0, index - 2), end = Math.min(lines.length, index + 3);
          matches.push({ packId:pack.id, packName:pack.name, sourceFile:source.file, lineNumber:index + 1, snippet:lines.slice(start, end).join('\n').slice(0, 2400) });
          if (matches.length >= limit) break;
        }
        if (matches.length >= limit) break;
      }
      if (packSearchable) searchablePacks++;
      if (matches.length >= limit) break;
    }
    return { content: [{ type: 'text', text: JSON.stringify({ query, searchablePacks, count:matches.length, matches }, null, 2) }] };
  }
  if (name === 'mycomind_prompt_pack_read_spec' || name === 'mycomind_prompt_pack_read_dossier' || name === 'mycomind_prompt_pack_read_source') {
    const catalog = await getCatalog();
    const pack = getPack(catalog, String(args.packId || ''));
    const isSource = name === 'mycomind_prompt_pack_read_source';
    const folder = isSource ? 'sources' : name === 'mycomind_prompt_pack_read_spec' ? 'specs' : 'dossiers';
    if (name === 'mycomind_prompt_pack_read_dossier' && !pack.dossierFile) throw new Error('No recovered dossier text is registered for this pack. The source may be pointer-only or awaiting export.');
    if (isSource && (!Array.isArray(pack.sourceFiles) || !pack.sourceFiles.length)) throw new Error('No original source files are registered for this pack.');
    const file = isSource ? String(args.file || pack.sourceFiles?.[0] || '') : name === 'mycomind_prompt_pack_read_spec' ? pack.specFile : `${pack.id}.txt`;
    if (!file) throw new Error('No build specification is registered for this pack.');
    if (isSource && !pack.sourceFiles?.includes(file)) throw new Error('That source file is not registered to this pack.');
    const page = await readBounded(folder, file, args.offset, args.length);
    return { content: [{ type: 'text', text: JSON.stringify({ packId:pack.id,sourceType:folder,sourceFile:file,...page }, null, 2) }] };
  }
  if (name === 'mycomind_prompt_pack_evaluate_gate') {
    return { content: [{ type: 'text', text: JSON.stringify(evaluateWorkflowGate({ requiredChecks:Array.isArray(args.requiredChecks)?args.requiredChecks.map(String):[], passedChecks:Array.isArray(args.passedChecks)?args.passedChecks.map(String):[], evidenceRefs:Array.isArray(args.evidenceRefs)?args.evidenceRefs.map(String):[], requireEvidence:args.requireEvidence as boolean|undefined, humanApprovalRequired:args.humanApprovalRequired as boolean|undefined, humanApproved:args.humanApproved as boolean|undefined }), null, 2) }] };
  }
  if (name === 'mycomind_problem_priority_score') {
    return { content: [{ type: 'text', text: JSON.stringify(calculateProblemPriority({ urgency:Number(args.urgency), severity:Number(args.severity), costOfInaction:Number(args.costOfInaction), leveragePotential:Number(args.leveragePotential) }), null, 2) }] };
  }
  if (name === 'mycomind_proof_or_kill_verdict') {
    return { content: [{ type: 'text', text: JSON.stringify(evaluateProofVerdict({ evidenceComplete:Boolean(args.evidenceComplete), winConditionMet:args.winConditionMet === null ? null : Boolean(args.winConditionMet), completedAction:Boolean(args.completedAction), evidenceContradictsThesis:Boolean(args.evidenceContradictsThesis), downsideUnacceptable:Boolean(args.downsideUnacceptable), repeatedFailure:Boolean(args.repeatedFailure), pivotEvidence:Boolean(args.pivotEvidence), progressCredible:Boolean(args.progressCredible) }), null, 2) }] };
  }
  if (name === 'mycomind_creative_finance_amortization') {
    return { content: [{ type: 'text', text: JSON.stringify(calculateLoanAmortization({ principal:Number(args.principal), annualRatePct:Number(args.annualRatePct), termMonths:Number(args.termMonths), paymentsMade:args.paymentsMade === undefined ? 0 : Number(args.paymentsMade) }), null, 2) }] };
  }
  if (name === 'mycomind_fundflow_opportunity_score') {
    return { content: [{ type:'text', text:JSON.stringify(evaluateFundFlowOpportunity({ category:args.category as 'aligned-foundation'|'relationship-based-donor'|'government-complex-rfp'|'lottery-ticket', factors:args.factors as any, evidenceRefs:args.evidenceRefs as any, humanConfirmed:Boolean(args.humanConfirmed), hardKillFlags:Array.isArray(args.hardKillFlags)?args.hardKillFlags.map(String):[], archiveThreshold:args.archiveThreshold === undefined ? undefined : Number(args.archiveThreshold), proceedThreshold:args.proceedThreshold === undefined ? undefined : Number(args.proceedThreshold) }), null, 2) }] };
  }
  if (name === 'mycomind_business_capacity') {
    return { content: [{ type:'text', text:JSON.stringify(calculateBusinessCapacity({ workingHoursPerWeek:Number(args.workingHoursPerWeek), nonBillableHoursPerWeek:Number(args.nonBillableHoursPerWeek), workingWeeksPerYear:Number(args.workingWeeksPerYear) }), null, 2) }] };
  }
  if (name === 'mycomind_true_rate_calculator') {
    return { content: [{ type:'text', text:JSON.stringify(calculateTrueRate({ annualOwnerCompensation:Number(args.annualOwnerCompensation), annualOperatingCosts:Number(args.annualOperatingCosts), annualReserveTarget:Number(args.annualReserveTarget), workingHoursPerWeek:Number(args.workingHoursPerWeek), nonBillableHoursPerWeek:Number(args.nonBillableHoursPerWeek), workingWeeksPerYear:Number(args.workingWeeksPerYear) }), null, 2) }] };
  }
  if (name === 'mycomind_offer_margin_calculator') {
    return { content: [{ type:'text', text:JSON.stringify(calculateOfferMargin({ price:Number(args.price), directDeliveryCosts:Number(args.directDeliveryCosts) }), null, 2) }] };
  }
  if (name === 'mycomind_pipeline_forecast') {
    return { content: [{ type:'text', text:JSON.stringify(forecastPipeline({ opportunities:Array.isArray(args.opportunities)?args.opportunities as any:[] }), null, 2) }] };
  }
  if (name === 'mycomind_cash_forecast') {
    return { content: [{ type:'text', text:JSON.stringify(forecastCash({ openingCash:Number(args.openingCash), entries:Array.isArray(args.entries)?args.entries as any:[] }), null, 2) }] };
  }
  if (name === 'mycomind_niche_opportunity_score') {
    return { content:[{type:'text',text:JSON.stringify(evaluateNicheOpportunity({factors:args.factors as any,evidenceRefs:args.evidenceRefs as any,ownerConfirmed:Boolean(args.ownerConfirmed),holdAtOrBelow:args.holdAtOrBelow===undefined?undefined:Number(args.holdAtOrBelow),pilotAtOrAbove:args.pilotAtOrAbove===undefined?undefined:Number(args.pilotAtOrAbove)}),null,2)}] };
  }
  if (name === 'mycomind_marketing_campaign_metrics') {
    return { content:[{type:'text',text:JSON.stringify(calculateMarketingCampaignMetrics({spend:Number(args.spend),impressions:Number(args.impressions),clicks:Number(args.clicks),leads:Number(args.leads),customers:Number(args.customers),attributedRevenue:Number(args.attributedRevenue)}),null,2)}] };
  }
  if (name === 'mycomind_prompt_pack_quality_audit') {
    return { content:[{type:'text',text:JSON.stringify(auditPromptPackQuality({checks:args.checks as any,evidenceRefs:args.evidenceRefs as any}),null,2)}] };
  }
  if (name === 'mycomind_acquireflow_sde_normalize') {
    return { content: [{ type:'text', text:JSON.stringify(calculateAcquireFlowSde({ startingEarnings:Number(args.startingEarnings), startingBasis:args.startingBasis as 'net-profit'|'stated-sde', currency:args.currency === undefined ? undefined : String(args.currency), adjustments:Array.isArray(args.adjustments)?args.adjustments as any:[] }), null, 2) }] };
  }
  if (name === 'mycomind_acquireflow_triage') {
    return { content: [{ type:'text', text:JSON.stringify(evaluateAcquireFlowTriage({ askingPrice:args.askingPrice === undefined || args.askingPrice === null ? null : Number(args.askingPrice), statedSde:args.statedSde === undefined || args.statedSde === null ? null : Number(args.statedSde), sellerArchetype:args.sellerArchetype as any, sellerArchetypeEvidenceRef:args.sellerArchetypeEvidenceRef === undefined ? undefined : String(args.sellerArchetypeEvidenceRef), scores:args.scores as any, scoreEvidenceRefs:args.scoreEvidenceRefs as any, hardKillFlags:Array.isArray(args.hardKillFlags)?args.hardKillFlags as any:[], multipleFlagThreshold:args.multipleFlagThreshold === undefined ? undefined : Number(args.multipleFlagThreshold), killReviewAtOrBelow:args.killReviewAtOrBelow === undefined ? undefined : Number(args.killReviewAtOrBelow), pursueAtOrAbove:args.pursueAtOrAbove === undefined ? undefined : Number(args.pursueAtOrAbove) }), null, 2) }] };
  }
  throw new Error(`Unknown prompt-pack operation: ${name}`);
});
await server.connect(new StdioServerTransport());
