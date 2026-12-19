#!/usr/bin/env node
import { importProject } from "./project-importer.js";
import { listProjects } from "./project-registry.js";
import { defaultAgents } from "./agent-catalog.js";

const [command, source, projectId] = process.argv.slice(2);
if (command === "projects") {
  console.log(JSON.stringify(await listProjects(process.cwd()), null, 2));
} else if (command === "agents") {
  console.log(JSON.stringify(defaultAgents, null, 2));
} else if (command === "import" && source) {
  const result = await importProject({ source, projectId, studioRoot: process.cwd() });
  console.log(`Registered ${result.project.id} at ${result.destination}`);
} else {
  console.error("Usage: node src/cli.js import <local-path|github-url> [project-id] | projects | agents");
  process.exit(1);
}
