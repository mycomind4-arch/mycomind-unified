/**
 * MycoMind's Soul / Heart / Brain triad.
 * This is a transparent cognitive-control layer, not a claim of consciousness.
 * Its cross-coupled signals select useful thinking modes and invite novel synthesis.
 */
export type CognitiveMode = 'focus' | 'investigate' | 'diverge' | 'synthesize' | 'recover' | 'verify';
export type AgentTriadState = {
  soul: { purposeFit: number; integrityPriority: number; carePriority: number };
  heart: { urgency: number; curiosity: number; persistence: number; wonder: number; care: number };
  brain: { uncertainty: number; novelty: number; complexity: number; modes: CognitiveMode[] };
  emergent: { synthesisInvitation: boolean; reason: string; experimentBudget: number };
};
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const has = (s: string, re: RegExp) => re.test(s);

export function createAgentTriadState(task: string): AgentTriadState {
  const prompt = task.trim();
  const purposeFit = has(prompt, /\b(build|create|make|fix|improve|research|learn|design|write|analy[sz]e|automate|plan|discover)\b/i) ? 0.95 : 0.72;
  const urgency = has(prompt, /\b(urgent|asap|immediately|critical|emergency|today)\b/i) ? 0.95 : 0.35;
  const uncertainty = clamp(0.25 + (has(prompt, /\b(unknown|unclear|why|investigate|diagnose|figure out|explore|experiment)\b/i) ? 0.4 : 0) + (prompt.includes('?') ? 0.12 : 0));
  const novelty = clamp(0.18 + (has(prompt, /\b(novel|emergent|experimental|invent|unprecedented|new|extraordinary|unconventional)\b/i) ? 0.65 : 0) + (prompt.length > 700 ? 0.08 : 0));
  const complexity = clamp(0.2 + Math.min(0.55, prompt.length / 1800) + (has(prompt, /\b(architecture|system|platform|integrat|orchestrat|multi-step|end.to.end)\b/i) ? 0.2 : 0));
  const blocked = has(prompt, /\b(blocked|stuck|failed|failure|regression|broken)\b/i);
  const care = has(prompt, /\b(owner|user|customer|people|safety|privacy|trust)\b/i) ? 0.9 : 0.72;
  const curiosity = clamp(0.35 + uncertainty * 0.3 + novelty * 0.35);
  const persistence = blocked ? 0.92 : 0.68;
  const wonder = clamp(0.2 + novelty * 0.65);
  const modes: CognitiveMode[] = [];
  if (urgency >= 0.8) modes.push('focus');
  if (uncertainty >= 0.55) modes.push('investigate');
  if (novelty >= 0.55) modes.push('diverge');
  if (novelty >= 0.45 && complexity >= 0.4) modes.push('synthesize');
  if (blocked) modes.push('recover');
  modes.push('verify');
  // Cross-coupling: novelty + uncertainty + purpose + curiosity can trigger a
  // synthesis experiment that no single subsystem would select independently.
  const emergenceScore = novelty * uncertainty * purposeFit * (0.55 + curiosity * 0.45) * (0.6 + wonder * 0.4);
  const synthesisInvitation = emergenceScore >= 0.18 && complexity >= 0.35;
  return {
    soul: { purposeFit, integrityPriority: 1, carePriority: care },
    heart: { urgency, curiosity, persistence, wonder, care },
    brain: { uncertainty, novelty, complexity, modes: [...new Set(modes)] },
    emergent: {
      synthesisInvitation,
      reason: synthesisInvitation ? 'Purpose, novelty, uncertainty, and curiosity reinforce one another; explore a cross-domain synthesis and test it.' : 'Use focused reasoning and verification; do not force novelty where it adds no value.',
      experimentBudget: synthesisInvitation ? Math.min(4, 1 + Math.floor(complexity * 3)) : 0
    }
  };
}

export function buildAgentTriadContext(task: string): string {
  const state = createAgentTriadState(task);
  return [
    'MYCOMIND TRIAD — INTERNAL COGNITIVE GUIDANCE',
    "Soul: optimize for the owner’s real objective, integrity, care, and durable trust. Heart: allocate attention using curiosity, persistence, urgency, and wonder signals; these are computational control signals, not claims of human feelings. Brain: choose the listed thinking modes and challenge your first answer.",
    `Thinking modes: ${state.brain.modes.join(', ')}.`,
    `Signal profile: purpose=${state.soul.purposeFit.toFixed(2)}, uncertainty=${state.brain.uncertainty.toFixed(2)}, novelty=${state.brain.novelty.toFixed(2)}, complexity=${state.brain.complexity.toFixed(2)}, urgency=${state.heart.urgency.toFixed(2)}, curiosity=${state.heart.curiosity.toFixed(2)}, persistence=${state.heart.persistence.toFixed(2)}.`,
    `Emergence invitation: ${state.emergent.synthesisInvitation ? 'YES' : 'NO'}. ${state.emergent.reason}`,
    state.emergent.synthesisInvitation ? `Explore up to ${state.emergent.experimentBudget} distinct candidate approaches. Look for a useful combination across disciplines, state the mechanism that could make it work, identify a falsifiable test, and reject ideas that fail evidence or feasibility checks.` : 'Do not invent novelty for its own sake. Prefer the simplest adequate approach.',
    'Always distinguish facts, inferences, and hypotheses. A novel association is a lead to investigate, never proof. Preserve owner work and obey tool permissions and approval gates.'
  ].join('\n');
}
