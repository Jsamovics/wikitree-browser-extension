import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createCompanionServer } from "./server.mjs";

test("only the configured Chrome extension can request the fixed comparison", async (t) => {
  const id = "a".repeat(32);
  let calls = 0;
  const server = createCompanionServer(id, async () => { calls++; return "comparison"; });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}/compare`;
  const request = (origin, body) => fetch(url, {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body,
  });
  assert.equal((await request("chrome-extension://" + "b".repeat(32), "{}")).status, 403);
  assert.equal((await request(`chrome-extension://${id}`, '{"synthetic":true,"name":"real data"}')).status, 413);
  assert.equal((await request(`chrome-extension://${id}`, '{"name":"real data"}')).status, 400);
  assert.equal(calls, 0);
  const response = await request(`chrome-extension://${id}`, "{}");
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { result: "comparison" });
  assert.equal(calls, 1);
});

test("requires an exact Chrome extension ID", () => {
  assert.throws(() => createCompanionServer("", () => {}), /WBE_EXTENSION_ID/);
  assert.throws(() => createCompanionServer("chrome-extension://anything", () => {}), /WBE_EXTENSION_ID/);
});
