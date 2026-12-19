const PROJECT_ID = /^[a-z][a-z0-9-]{1,62}$/;

export const workItemStates = ["proposed", "approved", "queued", "running", "blocked", "completed", "cancelled"];
export const autonomyLevels = ["observe", "propose", "execute-approved", "execute-low-risk"];

export function assertProjectId(value) {
  if (typeof value !== "string" || !PROJECT_ID.test(value)) {
    throw new Error("projectId must be lowercase kebab-case, start with a letter, and be at most 63 characters");
  }
  return value;
}

export function createProject(input) {
  assertProjectId(input.id);
  if (!input.displayName?.trim()) throw new Error("displayName is required");
  if (!input.source?.kind || !["local", "github"].includes(input.source.kind)) throw new Error("source.kind must be local or github");
  return {
    id: input.id,
    displayName: input.displayName.trim(),
    source: input.source,
    autonomyLevel: input.autonomyLevel ?? "propose",
    createdAt: input.createdAt ?? new Date().toISOString()
  };
}

export function createWorkItem(input) {
  if (!input.projectId || !input.title?.trim()) throw new Error("projectId and title are required");
  if (input.state && !workItemStates.includes(input.state)) throw new Error("invalid work-item state");
  return { state: "proposed", priority: "normal", ...input };
}
