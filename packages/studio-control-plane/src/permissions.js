import { autonomyLevels } from "./models.js";

const actionsByLevel = {
  observe: new Set(["inventory.read", "research.read", "monitor.read"]),
  propose: new Set(["inventory.read", "research.read", "monitor.read", "work.propose"]),
  "execute-approved": new Set(["inventory.read", "research.read", "monitor.read", "work.propose", "work.execute-approved"]),
  "execute-low-risk": new Set(["inventory.read", "research.read", "monitor.read", "work.propose", "work.execute-approved", "work.execute-low-risk"])
};

export function authorize({ autonomyLevel, action, approved = false }) {
  if (!autonomyLevels.includes(autonomyLevel)) throw new Error("unknown autonomy level");
  if (action === "work.execute-approved") return approved;
  return actionsByLevel[autonomyLevel].has(action);
}
