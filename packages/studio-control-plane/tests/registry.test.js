import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listProjects } from "../src/project-registry.js";
import { defaultAgents, agentsForWorkKind } from "../src/agent-catalog.js";

test("lists project manifests with their baseline inventory", async () => {
  const root = await mkdtemp(join(tmpdir(), "studio-registry-"));
  const projectDirectory = join(root, "projects", "example-app");
  await mkdir(projectDirectory, { recursive: true });
  await writeFile(join(projectDirectory, "studio.project.yaml"), "apiVersion: studio/v1alpha1\nkind: Project\nmetadata:\n  id: example-app\n  name: Example App\nspec:\n  autonomy: propose\n  source:\n    kind: local\n    location: /work/example-app\n");
  await writeFile(join(projectDirectory, "baseline-inventory.json"), JSON.stringify({ git: { isRepository: true } }));

  const projects = await listProjects(root);

  assert.equal(projects.length, 1);
  assert.equal(projects[0].id, "example-app");
  assert.equal(projects[0].source.kind, "local");
  assert.equal(projects[0].inventory.git.isRepository, true);
});

test("maps only approved agent kinds to their matching work", () => {
  assert.deepEqual(agentsForWorkKind("research").map((agent) => agent.id), ["researcher"]);
  assert.ok(defaultAgents.every((agent) => agent.allowedActions.includes("work.propose")));
});
