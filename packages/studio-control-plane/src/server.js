import http from "node:http";
import { listProjects } from "./project-registry.js";
import { defaultAgents } from "./agent-catalog.js";

function sendJson(response, status, body) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  response.end(`${JSON.stringify(body)}\n`);
}

export function createStudioServer({ studioRoot = process.cwd() } = {}) {
  return http.createServer(async (request, response) => {
    if (request.method !== "GET") return sendJson(response, 404, { error: "not found" });
    const { pathname } = new URL(request.url, "http://localhost");
    if (pathname === "/health") return sendJson(response, 200, { status: "ok", service: "studio" });
    if (pathname === "/agents") return sendJson(response, 200, defaultAgents);
    if (pathname === "/projects") {
      try { return sendJson(response, 200, await listProjects(studioRoot)); }
      catch (error) { return sendJson(response, 500, { error: "project registry unavailable", detail: error.message }); }
    }
    return sendJson(response, 404, { error: "not found" });
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number.parseInt(process.env.STUDIO_PORT ?? "43110", 10);
  const server = createStudioServer();
  server.listen(port, "127.0.0.1", () => console.log(`Studio listening on http://127.0.0.1:${port}`));
  const stop = () => server.close(() => process.exit(0));
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}
