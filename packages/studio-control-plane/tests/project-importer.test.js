import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { importProject } from "../src/project-importer.js";

test("imports a local git project without changing its repository", async () => {
  const source = await mkdtemp(join(tmpdir(), "studio-source-"));
  await mkdir(join(source, ".git"));
  await writeFile(join(source, "package.json"), '{"name":"sample-app","scripts":{"test":"node --test"}}');
  await writeFile(join(source, "README.md"), "# Sample App\n");
  const studioRoot = await mkdtemp(join(tmpdir(), "studio-root-"));

  const result = await importProject({
    source,
    studioRoot,
    projectId: "sample-app",
    displayName: "Sample App"
  });

  assert.equal(result.project.id, "sample-app");
  assert.equal(result.project.source.kind, "local");
  assert.equal(result.project.source.path, source);
  assert.equal(result.inventory.git.isRepository, true);
  assert.deepEqual(result.inventory.packageManagers, ["npm"]);
  assert.match(result.manifest, /id: sample-app/);
});

test("rejects an unsafe project id before writing files", async () => {
  await assert.rejects(
    () => importProject({ source: "/tmp/example", studioRoot: "/tmp/studio", projectId: "../escape" }),
    /projectId/
  );
});

test("registers a GitHub project without cloning or contacting the repository", async () => {
  const studioRoot = await mkdtemp(join(tmpdir(), "studio-root-"));
  const result = await importProject({
    source: "https://github.com/example/control-plane.git",
    studioRoot,
    projectId: "control-plane"
  });

  assert.deepEqual(result.project.source, {
    kind: "github",
    repository: "example/control-plane",
    url: "https://github.com/example/control-plane"
  });
  assert.match(result.inventory.note, /does not clone/);
});
