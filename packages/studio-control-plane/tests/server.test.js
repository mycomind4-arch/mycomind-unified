import test from "node:test";
import assert from "node:assert/strict";
import { createStudioServer } from "../src/server.js";

async function request(server, path) {
  const address = server.address();
  return fetch(`http://127.0.0.1:${address.port}${path}`);
}

test("localhost server exposes health without exposing a write endpoint", async (t) => {
  const server = createStudioServer({ studioRoot: process.cwd() });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());

  const health = await request(server, "/health");
  assert.deepEqual(await health.json(), { status: "ok", service: "studio" });

  const mutation = await request(server, "/work-items");
  assert.equal(mutation.status, 404);
});

test("localhost server reports registered projects", async (t) => {
  const server = createStudioServer({ studioRoot: process.cwd() });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());

  const response = await request(server, "/projects");
  assert.equal(response.status, 200);
  assert.ok(Array.isArray(await response.json()));
});
