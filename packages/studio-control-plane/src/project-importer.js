import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { createProject, assertProjectId } from "./models.js";

const yaml = (project, inventory) => `apiVersion: studio/v1alpha1\nkind: Project\nmetadata:\n  id: ${project.id}\n  name: ${project.displayName}\nspec:\n  autonomy: ${project.autonomyLevel}\n  source:\n    kind: ${project.source.kind}\n    location: ${project.source.kind === "local" ? project.source.path : project.source.repository}\n  inventory:\n    generatedAt: ${inventory.generatedAt}\n    gitRepository: ${inventory.git.isRepository}\n    packageManagers: [${inventory.packageManagers.join(", ")}]\n`;

async function fileExists(path) { try { await readFile(path); return true; } catch { return false; } }

async function localInventory(path) {
  const packageManagers = [];
  if (await fileExists(join(path, "package-lock.json")) || await fileExists(join(path, "package.json"))) packageManagers.push("npm");
  if (await fileExists(join(path, "pnpm-lock.yaml"))) packageManagers.push("pnpm");
  if (await fileExists(join(path, "yarn.lock"))) packageManagers.push("yarn");
  const packageJson = await fileExists(join(path, "package.json")) ? JSON.parse(await readFile(join(path, "package.json"), "utf8")) : null;
  return { generatedAt: new Date().toISOString(), git: { isRepository: existsSync(join(path, ".git")) }, packageManagers, runtime: { packageName: packageJson?.name ?? null, scripts: Object.keys(packageJson?.scripts ?? {}) } };
}

function githubSource(source) {
  const match = source.match(/^(?:https:\/\/github\.com\/|github:)([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/);
  if (!match) return null;
  return { kind: "github", repository: `${match[1]}/${match[2]}`, url: `https://github.com/${match[1]}/${match[2]}` };
}

export async function importProject({ source, studioRoot, projectId = basename(source).replace(/\.git$/, ""), displayName, autonomyLevel }) {
  assertProjectId(projectId);
  const remote = githubSource(source);
  const resolvedSource = remote ? null : resolve(source);
  if (!remote && !existsSync(resolvedSource)) throw new Error("local project source does not exist");
  const project = createProject({ id: projectId, displayName: displayName ?? projectId, source: remote ?? { kind: "local", path: resolvedSource }, autonomyLevel });
  const inventory = remote
    ? { generatedAt: new Date().toISOString(), git: { isRepository: true, remote: remote.url }, packageManagers: [], runtime: { packageName: null, scripts: [] }, note: "Remote registration does not clone or modify the repository. Run inventory after an explicit local checkout." }
    : await localInventory(resolvedSource);
  const manifest = yaml(project, inventory);
  const destination = join(resolve(studioRoot), "projects", project.id);
  await mkdir(destination, { recursive: true });
  await Promise.all([
    writeFile(join(destination, "studio.project.yaml"), manifest),
    writeFile(join(destination, "baseline-inventory.json"), `${JSON.stringify(inventory, null, 2)}\n`)
  ]);
  return { project, inventory, manifest, destination };
}
