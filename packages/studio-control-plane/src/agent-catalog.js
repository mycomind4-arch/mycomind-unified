const baseActions = ["inventory.read", "research.read", "monitor.read", "work.propose"];

export const defaultAgents = Object.freeze([
  { id: "builder", workKinds: ["build"], allowedActions: [...baseActions, "work.execute-approved"], description: "Implements explicitly approved repository changes." },
  { id: "researcher", workKinds: ["research"], allowedActions: baseActions, description: "Collects and records evidence; cannot modify a project." },
  { id: "monitor", workKinds: ["monitor"], allowedActions: baseActions, description: "Observes configured signals and proposes follow-up work." },
  { id: "maintainer", workKinds: ["maintenance"], allowedActions: [...baseActions, "work.execute-approved"], description: "Performs explicitly approved maintenance." }
]);

export function agentsForWorkKind(workKind) {
  return defaultAgents.filter((agent) => agent.workKinds.includes(workKind));
}
