import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

function field(contents, label) {
  const match = contents.match(new RegExp(`^\\s*${label}:\\s*(.+)$`, "m"));
  return match?.[1]?.trim() ?? null;
}

function parseManifest(contents) {
  const source = contents.match(/^  source:\n    kind: (.+)\n    location: (.+)$/m);
  return {
    id: field(contents, "id"),
    displayName: field(contents, "name"),
    autonomyLevel: field(contents, "autonomy"),
    source: { kind: source?.[1]?.trim() ?? null, location: source?.[2]?.trim() ?? null }
  };
}

export async function listProjects(studioRoot) {
  const directory = join(resolve(studioRoot), "projects");
  let entries;
  try { entries = await readdir(directory, { withFileTypes: true }); } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
  return Promise.all(entries.filter((entry) => entry.isDirectory()).map(async (entry) => {
    const path = join(directory, entry.name);
    const [manifest, inventory] = await Promise.all([
      readFile(join(path, "studio.project.yaml"), "utf8"),
      readFile(join(path, "baseline-inventory.json"), "utf8")
    ]);
    return { ...parseManifest(manifest), inventory: JSON.parse(inventory), manifestPath: join(path, "studio.project.yaml") };
  }));
}
